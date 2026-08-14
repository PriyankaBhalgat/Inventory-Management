import bcrypt from "bcryptjs";
import { prisma } from "../lib/prisma.js";
import { signToken } from "../lib/jwt.js";
import { UnauthorizedError, ForbiddenError, NotFoundError, ConflictError, AppError } from "../utils/errors.js";
import { recordAudit } from "./audit.service.js";
import { notifyAllSuperAdmins } from "./notification.service.js";
import { Role } from "@prisma/client";

const SALT_ROUNDS = 12;

export function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, SALT_ROUNDS);
}

export function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export async function login(usernameOrEmail: string, password: string, ipAddress?: string) {
  const user = await prisma.user.findFirst({
    where: {
      OR: [{ username: usernameOrEmail }, { email: usernameOrEmail.toLowerCase() }],
    },
    include: { department: true },
  });

  if (!user || !(await verifyPassword(password, user.passwordHash))) {
    throw new UnauthorizedError("Invalid credentials");
  }

  if (user.status === "INACTIVE") {
    throw new ForbiddenError("This account has been deactivated. Contact your administrator.");
  }
  if (user.status === "PENDING") {
    throw new ForbiddenError("This account is pending activation. Contact your administrator.");
  }

  const token = signToken({
    sub: user.id,
    role: user.role,
    departmentId: user.departmentId,
    username: user.username,
    email: user.email,
  });

  await prisma.user.update({
    where: { id: user.id },
    data: { lastLoginAt: new Date() },
  });

  await recordAudit({
    userId: user.id,
    action: "LOGIN",
    module: "auth",
    ipAddress,
  });

  return {
    token,
    user: {
      id: user.id,
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.email,
      username: user.username,
      phone: user.phone,
      employeeId: user.employeeId,
      role: user.role,
      status: user.status,
      departmentId: user.departmentId,
      departmentName: user.department?.name ?? null,
      departmentCode: user.department?.code ?? null,
      mustChangePassword: user.mustChangePassword,
      profilePhoto: user.profilePhoto,
    },
  };
}

export async function logout(userId: string, ipAddress?: string) {
  await recordAudit({ userId, action: "LOGOUT", module: "auth", ipAddress });
  return { success: true };
}

export async function requestPasswordReset(email: string, ipAddress?: string) {
  const user = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
  if (!user) {
    // Do not reveal whether the email exists
    return { success: true };
  }
  // Dev-mode: return a temporary reset token via audit. In production this would be emailed.
  const tempPassword = `Temp@${Math.random().toString(36).slice(2, 10)}`;
  await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash: await hashPassword(tempPassword), mustChangePassword: true },
  });
  await recordAudit({
    userId: user.id,
    action: "RESET_PASSWORD",
    module: "auth",
    ipAddress,
    newValue: { note: "Password reset requested; temporary password issued" },
  });
  return { success: true, devTempPassword: tempPassword };
}

export async function changePassword(
  userId: string,
  currentPassword: string,
  newPassword: string,
  ipAddress?: string
) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw new NotFoundError("User");

  if (!(await verifyPassword(currentPassword, user.passwordHash))) {
    throw new UnauthorizedError("Current password is incorrect");
  }

  await prisma.user.update({
    where: { id: userId },
    data: { passwordHash: await hashPassword(newPassword), mustChangePassword: false },
  });

  await recordAudit({ userId, action: "RESET_PASSWORD", module: "auth", ipAddress });
  return { success: true };
}

/** Admin-initiated password reset for another user (Super Admin only). */
export async function adminResetPassword(userId: string, newPassword: string, adminId: string, ipAddress?: string) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw new NotFoundError("User");

  await prisma.user.update({
    where: { id: userId },
    data: { passwordHash: await hashPassword(newPassword), mustChangePassword: true },
  });

  await recordAudit({
    userId: adminId,
    action: "RESET_PASSWORD",
    module: "users",
    recordId: userId,
    ipAddress,
    newValue: { resetFor: user.username, mustChange: true },
  });
  return { success: true };
}

export function validatePasswordStrength(password: string): string | null {
  if (password.length < 8) return "Password must be at least 8 characters";
  if (!/[a-z]/.test(password)) return "Password must contain a lowercase letter";
  if (!/[A-Z]/.test(password)) return "Password must contain an uppercase letter";
  if (!/[0-9]/.test(password)) return "Password must contain a number";
  return null;
}

export async function createUserAccount(data: {
  firstName: string;
  lastName: string;
  email: string;
  username: string;
  password: string;
  role: Role;
  departmentId?: string | null;
  phone?: string | null;
  employeeId?: string | null;
  createdById: string;
}) {
  const passwordIssue = validatePasswordStrength(data.password);
  if (passwordIssue) throw new AppError(422, passwordIssue, "VALIDATION_ERROR");

  if (data.role !== "SUPER_ADMIN" && !data.departmentId) {
    throw new AppError(422, "A department is required for non-admin users", "VALIDATION_ERROR");
  }
  if (data.role === "SUPER_ADMIN" && data.departmentId) {
    throw new AppError(422, "Super Admins are not assigned to a department", "VALIDATION_ERROR");
  }

  const existing = await prisma.user.findFirst({
    where: {
      OR: [{ email: data.email.toLowerCase() }, { username: data.username }, { employeeId: data.employeeId ?? "never" }],
    },
  });
  if (existing) {
    if (existing.email === data.email.toLowerCase()) throw new ConflictError("Email already in use");
    if (existing.username === data.username) throw new ConflictError("Username already in use");
    throw new ConflictError("Employee ID already in use");
  }

  const user = await prisma.user.create({
    data: {
      firstName: data.firstName,
      lastName: data.lastName,
      email: data.email.toLowerCase(),
      username: data.username,
      passwordHash: await hashPassword(data.password),
      role: data.role,
      departmentId: data.role === "SUPER_ADMIN" ? null : data.departmentId,
      phone: data.phone ?? null,
      employeeId: data.employeeId ?? null,
      status: "ACTIVE",
      createdBy: data.createdById,
    },
    include: { department: true },
  });

  await recordAudit({
    userId: data.createdById,
    action: "CREATE",
    module: "users",
    recordId: user.id,
    ipAddress: undefined,
    newValue: { username: user.username, role: user.role, departmentId: user.departmentId },
  });

  await notifyAllSuperAdmins({
    type: "SYSTEM",
    title: "New user account",
    message: `${data.firstName} ${data.lastName} (${user.username}) was created`,
    link: "/users",
  });

  return user;
}

export function publicUser(user: {
  id: string; firstName: string; lastName: string; email: string; username: string;
  phone: string | null; employeeId: string | null; role: Role; status: string;
  departmentId: string | null; department?: { id: string; name: string; code: string } | null;
  profilePhoto: string | null; lastLoginAt: Date | null; createdAt: Date;
}) {
  return {
    id: user.id,
    firstName: user.firstName,
    lastName: user.lastName,
    fullName: `${user.firstName} ${user.lastName}`,
    email: user.email,
    username: user.username,
    phone: user.phone,
    employeeId: user.employeeId,
    role: user.role,
    status: user.status,
    departmentId: user.departmentId,
    departmentName: user.department?.name ?? null,
    departmentCode: user.department?.code ?? null,
    profilePhoto: user.profilePhoto,
    lastLoginAt: user.lastLoginAt,
    createdAt: user.createdAt,
  };
}