import { Prisma, Role } from "@prisma/client";
import { prisma } from "../lib/prisma.js";
import { AppError, ConflictError, ForbiddenError, NotFoundError } from "../utils/errors.js";
import { paginate, parsePagination } from "../utils/pagination.js";
import { recordAudit } from "./audit.service.js";
import { adminResetPassword, createUserAccount, publicUser } from "./auth.service.js";
import { AuthUser } from "../middleware/auth.js";

export async function listUsers(query: Record<string, unknown>) {
  const { page, pageSize } = parsePagination(query);
  const where: Record<string, unknown> = {
    ...(query.search
      ? {
          OR: [
            { firstName: { contains: String(query.search), mode: "insensitive" as const } },
            { lastName: { contains: String(query.search), mode: "insensitive" as const } },
            { email: { contains: String(query.search), mode: "insensitive" as const } },
            { username: { contains: String(query.search), mode: "insensitive" as const } },
            { employeeId: { contains: String(query.search), mode: "insensitive" as const } },
          ],
        }
      : {}),
    ...(query.role ? { role: String(query.role) as Role } : {}),
    ...(query.status ? { status: String(query.status) } : {}),
    ...(query.departmentId ? { departmentId: String(query.departmentId) } : {}),
  };

  const sortField = String(query.sortBy ?? "createdAt");
  const sortDir = query.sortDir === "asc" ? "asc" : "desc";
  const allowedSorts = ["firstName", "lastName", "email", "role", "status", "createdAt", "lastLoginAt"];
  const orderBy = allowedSorts.includes(sortField)
    ? { [sortField]: sortDir }
    : { createdAt: "desc" as const };

  const result = await paginate(
    prisma.user,
    where,
    { department: { select: { id: true, name: true, code: true } } },
    orderBy,
    { page, pageSize }
  );

  return { ...result, items: result.items.map(publicUser) };
}

export async function getUser(id: string) {
  const user = await prisma.user.findUnique({
    where: { id },
    include: { department: { select: { id: true, name: true, code: true } } },
  });
  if (!user) throw new NotFoundError("User");
  return publicUser(user as any);
}

export async function createUser(
  admin: AuthUser,
  input: {
    firstName: string;
    lastName: string;
    email: string;
    phone?: string | null;
    employeeId?: string | null;
    username: string;
    password: string;
    role: Role;
    departmentId?: string | null;
  }
) {
  const user = await createUserAccount({
    ...input,
    createdById: admin.id,
  });

  await recordAudit({
    userId: admin.id,
    action: "CREATE",
    module: "users",
    recordId: user.id,
    newValue: { username: user.username, role: user.role, departmentId: user.departmentId },
  });

  return publicUser(user as any);
}

export async function updateUser(
  admin: AuthUser,
  id: string,
  input: Partial<{
    firstName: string;
    lastName: string;
    email: string;
    phone: string | null;
    employeeId: string | null;
    username: string;
    role: Role;
    departmentId: string | null;
    status: string;
  }>
) {
  const existing = await prisma.user.findUnique({ where: { id } });
  if (!existing) throw new NotFoundError("User");

  if (existing.role === "SUPER_ADMIN" && input.role && input.role !== "SUPER_ADMIN") {
    const admins = await prisma.user.count({ where: { role: "SUPER_ADMIN" } });
    if (admins <= 1) {
      throw new AppError(422, "Cannot remove the last Super Admin", "VALIDATION_ERROR");
    }
  }
  if (input.role === "SUPER_ADMIN" && input.departmentId) {
    throw new AppError(422, "Super Admins are not assigned to a department", "VALIDATION_ERROR");
  }
  if (input.role && input.role !== "SUPER_ADMIN" && !input.departmentId && !existing.departmentId) {
    throw new AppError(422, "A department is required for non-admin users", "VALIDATION_ERROR");
  }

  if (input.email && input.email.toLowerCase() !== existing.email) {
    const dup = await prisma.user.findUnique({ where: { email: input.email.toLowerCase() } });
    if (dup) throw new ConflictError("Email already in use");
  }
  if (input.username && input.username !== existing.username) {
    const dup = await prisma.user.findUnique({ where: { username: input.username } });
    if (dup) throw new ConflictError("Username already in use");
  }
  if (input.employeeId && input.employeeId !== existing.employeeId) {
    const dup = await prisma.user.findUnique({ where: { employeeId: input.employeeId } });
    if (dup) throw new ConflictError("Employee ID already in use");
  }

  if (input.departmentId) {
    const department = await prisma.department.findUnique({ where: { id: input.departmentId } });
    if (!department) throw new NotFoundError("Department");
  }

  const wasManager = existing.role === "DEPARTMENT_MANAGER";
  const user = await prisma.user.update({
    where: { id },
    data: {
      ...(input.firstName !== undefined ? { firstName: input.firstName } : {}),
      ...(input.lastName !== undefined ? { lastName: input.lastName } : {}),
      ...(input.email !== undefined ? { email: input.email.toLowerCase() } : {}),
      ...(input.phone !== undefined ? { phone: input.phone } : {}),
      ...(input.employeeId !== undefined ? { employeeId: input.employeeId } : {}),
      ...(input.username !== undefined ? { username: input.username } : {}),
      ...(input.role !== undefined ? { role: input.role } : {}),
      ...(input.departmentId !== undefined
        ? { departmentId: input.departmentId === "" ? null : input.departmentId }
        : {}),
      ...(input.status !== undefined ? { status: input.status as any } : {}),
      updatedBy: admin.id,
    },
    include: { department: { select: { id: true, name: true, code: true } } },
  });

  // If a manager was demoted or moved, clear their department managerId references
  if (wasManager && input.role && input.role !== "DEPARTMENT_MANAGER") {
    await prisma.department.updateMany({ where: { managerId: id }, data: { managerId: null } });
  }

  await recordAudit({
    userId: admin.id,
    action: "UPDATE",
    module: "users",
    recordId: id,
    previousValue: { role: existing.role, departmentId: existing.departmentId, status: existing.status },
    newValue: { role: user.role, departmentId: user.departmentId, status: user.status },
  });

  return publicUser(user as any);
}

export async function setUserStatus(admin: AuthUser, id: string, active: boolean) {
  const existing = await prisma.user.findUnique({ where: { id } });
  if (!existing) throw new NotFoundError("User");

  if (existing.role === "SUPER_ADMIN" && !active) {
    const admins = await prisma.user.count({ where: { role: "SUPER_ADMIN" } });
    if (admins <= 1) {
      throw new AppError(422, "Cannot deactivate the last Super Admin", "VALIDATION_ERROR");
    }
  }

  const user = await prisma.user.update({
    where: { id },
    data: { status: active ? "ACTIVE" : "INACTIVE", updatedBy: admin.id },
  });

  await recordAudit({
    userId: admin.id,
    action: "UPDATE",
    module: "users",
    recordId: id,
    previousValue: { status: existing.status },
    newValue: { status: user.status },
  });

  return publicUser(user as any);
}

export async function resetUserPassword(
  admin: AuthUser,
  id: string,
  newPassword: string
) {
  const existing = await prisma.user.findUnique({ where: { id } });
  if (!existing) throw new NotFoundError("User");

  await adminResetPassword(id, newPassword, admin.id, undefined);
  return { success: true };
}

export async function getManagerCandidates(caller: AuthUser, departmentId?: string) {
  const effectiveDepartment =
    caller.role === "SUPER_ADMIN" ? departmentId ?? undefined : caller.departmentId ?? undefined;
  const where = {
    role: { in: ["DEPARTMENT_MANAGER", "DEPARTMENT_USER"] as Role[] },
    status: "ACTIVE" as const,
    ...(effectiveDepartment ? { departmentId: effectiveDepartment } : {}),
  };
  const users = await prisma.user.findMany({
    where,
    select: { id: true, firstName: true, lastName: true, email: true, departmentId: true },
    orderBy: { firstName: "asc" },
    take: 500,
  });
  return users;
}

export async function getDashboardStats(user: AuthUser) {
  const scope = user.role === "SUPER_ADMIN" ? null : user.departmentId;
  const deptFilter = scope ? { departmentId: scope } : {};

  const [totalItems, stockValueAgg, lowStock, outOfStock, pendingRequests, recentTransactions, recentItems] =
    await Promise.all([
      prisma.inventoryItem.count({ where: deptFilter }),
      prisma.$queryRaw<{ total: unknown }[]>`
        SELECT COALESCE(SUM("quantity" * "unitCost"), 0) AS total
        FROM "InventoryItem"
        ${scope ? Prisma.sql`WHERE "departmentId" = ${scope}::uuid` : Prisma.empty}
      `.then((rows) => rows[0]?.total ?? 0),
      prisma.inventoryItem.count({
        where: { ...deptFilter, status: "LOW_STOCK" },
      }),
      prisma.inventoryItem.count({
        where: { ...deptFilter, status: "OUT_OF_STOCK" },
      }),
      prisma.stockRequest.count({ where: { ...deptFilter, status: "PENDING" } }),
      prisma.inventoryTransaction.findMany({
        where: deptFilter,
        include: {
          item: { select: { id: true, name: true, sku: true, unit: true } },
          department: { select: { id: true, name: true, code: true } },
          user: { select: { id: true, firstName: true, lastName: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 8,
      }),
      prisma.inventoryItem.findMany({
        where: { ...deptFilter, status: { in: ["LOW_STOCK", "OUT_OF_STOCK"] } },
        include: { department: { select: { name: true, code: true } } },
        orderBy: { quantity: "asc" },
        take: 8,
      }),
    ]);

  return {
    totalItems,
    totalValue: Number(stockValueAgg),
    lowStock,
    outOfStock,
    pendingRequests,
    recentTransactions,
    lowStockItems: recentItems,
  };
}