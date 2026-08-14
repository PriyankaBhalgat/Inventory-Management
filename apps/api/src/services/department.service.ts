import { DepartmentStatus } from "@prisma/client";
import { prisma } from "../lib/prisma.js";
import { AppError, ConflictError, NotFoundError } from "../utils/errors.js";
import { paginate, parsePagination } from "../utils/pagination.js";
import { recordAudit } from "./audit.service.js";
import { AuthUser } from "../middleware/auth.js";

export async function listDepartments(query: Record<string, unknown>) {
  const { page, pageSize } = parsePagination(query);
  const where: Record<string, unknown> = {
    ...(query.search
      ? {
          OR: [
            { name: { contains: String(query.search), mode: "insensitive" as const } },
            { code: { contains: String(query.search), mode: "insensitive" as const } },
          ],
        }
      : {}),
    ...(query.status ? { status: String(query.status) as DepartmentStatus } : {}),
  };

  const result = await paginate(
    prisma.department,
    where,
    {
      _count: { select: { users: true, inventory: true } },
    },
    { name: "asc" },
    { page, pageSize }
  );

  return {
    ...result,
    items: result.items.map((d: any) => ({
      ...d,
      userCount: d._count.users,
      inventoryCount: d._count.inventory,
      _count: undefined,
    })),
  };
}

export async function getAllDepartments() {
  return prisma.department.findMany({
    where: { status: "ACTIVE" },
    select: { id: true, name: true, code: true },
    orderBy: { name: "asc" },
  });
}

export async function getDepartment(id: string) {
  const department = await prisma.department.findUnique({
    where: { id },
    include: {
      users: {
        select: { id: true, firstName: true, lastName: true, email: true, role: true, status: true },
      },
      _count: { select: { users: true, inventory: true, assets: true, requests: true } },
    },
  });
  if (!department) throw new NotFoundError("Department");
  return department;
}

export async function createDepartment(
  user: AuthUser,
  input: { code: string; name: string; description?: string | null; managerId?: string | null }
) {
  const code = input.code.trim().toUpperCase();
  const name = input.name.trim();

  const existingCode = await prisma.department.findUnique({ where: { code } });
  if (existingCode) throw new ConflictError(`Department code "${code}" already exists`);
  const existingName = await prisma.department.findUnique({ where: { name } });
  if (existingName) throw new ConflictError(`Department "${name}" already exists`);

  if (input.managerId) {
    const manager = await prisma.user.findUnique({ where: { id: input.managerId } });
    if (!manager) throw new NotFoundError("Manager");
    if (manager.role === "SUPER_ADMIN") {
      throw new AppError(422, "A Super Admin cannot be a department manager", "VALIDATION_ERROR");
    }
  }

  const department = await prisma.department.create({
    data: {
      code,
      name,
      description: input.description ?? null,
      managerId: input.managerId ?? null,
      createdBy: user.id,
    },
  });

  if (input.managerId) {
    await prisma.user.update({
      where: { id: input.managerId },
      data: { departmentId: department.id, role: "DEPARTMENT_MANAGER" },
    });
  }

  await recordAudit({
    userId: user.id,
    action: "CREATE",
    module: "departments",
    recordId: department.id,
    newValue: { code, name, managerId: input.managerId ?? null },
  });

  return department;
}

export async function updateDepartment(
  id: string,
  user: AuthUser,
  input: { code?: string; name?: string; description?: string | null; managerId?: string | null }
) {
  const existing = await prisma.department.findUnique({ where: { id } });
  if (!existing) throw new NotFoundError("Department");

  const code = input.code?.trim().toUpperCase();
  const name = input.name?.trim();

  if (code && code !== existing.code) {
    const dup = await prisma.department.findUnique({ where: { code } });
    if (dup) throw new ConflictError(`Department code "${code}" already exists`);
  }
  if (name && name !== existing.name) {
    const dup = await prisma.department.findUnique({ where: { name } });
    if (dup) throw new ConflictError(`Department "${name}" already exists`);
  }
  if (input.managerId) {
    const manager = await prisma.user.findUnique({ where: { id: input.managerId } });
    if (!manager) throw new NotFoundError("Manager");
    if (manager.role === "SUPER_ADMIN") {
      throw new AppError(422, "A Super Admin cannot be a department manager", "VALIDATION_ERROR");
    }
  }

  const department = await prisma.department.update({
    where: { id },
    data: {
      ...(code ? { code } : {}),
      ...(name ? { name } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.managerId !== undefined ? { managerId: input.managerId } : {}),
      updatedBy: user.id,
    },
  });

  if (input.managerId !== undefined) {
    if (input.managerId) {
      await prisma.user.update({
        where: { id: input.managerId },
        data: { departmentId: department.id, role: "DEPARTMENT_MANAGER" },
      });
    }
    if (existing.managerId && existing.managerId !== input.managerId) {
      await prisma.user.update({
        where: { id: existing.managerId },
        data: { role: "DEPARTMENT_USER" },
      });
    }
  }

  await recordAudit({
    userId: user.id,
    action: "UPDATE",
    module: "departments",
    recordId: id,
    previousValue: { code: existing.code, name: existing.name },
    newValue: { code: department.code, name: department.name },
  });

  return department;
}

export async function setDepartmentStatus(id: string, user: AuthUser, active: boolean) {
  const existing = await prisma.department.findUnique({ where: { id } });
  if (!existing) throw new NotFoundError("Department");

  const department = await prisma.department.update({
    where: { id },
    data: { status: active ? "ACTIVE" : "INACTIVE", updatedBy: user.id },
  });

  if (!active) {
    // Deactivate department users too, so inactive departments cannot log in
    await prisma.user.updateMany({
      where: { departmentId: id, role: { not: "SUPER_ADMIN" } },
      data: { status: "INACTIVE" },
    });
  }

  await recordAudit({
    userId: user.id,
    action: "UPDATE",
    module: "departments",
    recordId: id,
    previousValue: { status: existing.status },
    newValue: { status: department.status },
  });

  return department;
}