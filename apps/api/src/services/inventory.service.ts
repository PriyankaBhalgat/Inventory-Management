import { InventoryStatus, Prisma, TransactionType } from "@prisma/client";
import { prisma } from "../lib/prisma.js";
import {
  AppError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from "../utils/errors.js";
import {
  buildWhereFromDepartment,
  computeInventoryStatus,
  decimalToString,
  paginate,
  parsePagination,
} from "../utils/pagination.js";
import { recordAudit } from "./audit.service.js";
import { notifyDepartment } from "./notification.service.js";
import { AuthUser } from "../middleware/auth.js";

const itemInclude = {
  department: { select: { id: true, name: true, code: true } },
  category: { select: { id: true, name: true } },
  supplier: { select: { id: true, name: true } },
  location: { select: { id: true, name: true } },
  createdByUser: { select: { id: true, firstName: true, lastName: true } },
  updatedByUser: { select: { id: true, firstName: true, lastName: true } },
} satisfies Prisma.InventoryItemInclude;

export function serializeItem(item: any) {
  return {
    ...item,
    unitCost: decimalToString(item.unitCost),
    totalValue: Math.round((decimalToString(item.unitCost) as number) * item.quantity * 100) / 100,
  };
}

type ItemCreateInput = {
  sku: string;
  name: string;
  categoryId?: string | null;
  subcategory?: string | null;
  description?: string | null;
  brand?: string | null;
  model?: string | null;
  serialNumber?: string | null;
  unit?: string;
  quantity?: number;
  minStockLevel?: number;
  maxStockLevel?: number;
  unitCost?: number;
  supplierId?: string | null;
  locationId?: string | null;
  purchaseDate?: Date | null;
  warrantyExpiry?: Date | null;
  departmentId?: string | null;
};

export async function listItems(
  user: AuthUser,
  query: Record<string, unknown>
) {
  const { page, pageSize } = parsePagination(query);
  const scope = user.role === "SUPER_ADMIN"
    ? (query.departmentId ? String(query.departmentId) : null)
    : user.departmentId;

  const where = buildWhereFromDepartment(scope, {
    ...(query.search
      ? {
          OR: [
            { name: { contains: String(query.search), mode: "insensitive" as const } },
            { sku: { contains: String(query.search), mode: "insensitive" as const } },
            { brand: { contains: String(query.search), mode: "insensitive" as const } },
            { serialNumber: { contains: String(query.search), mode: "insensitive" as const } },
          ],
        }
      : {}),
    ...(query.categoryId ? { categoryId: String(query.categoryId) } : {}),
    ...(query.supplierId ? { supplierId: String(query.supplierId) } : {}),
    ...(query.locationId ? { locationId: String(query.locationId) } : {}),
    ...(query.status ? { status: String(query.status) as InventoryStatus } : {}),
    ...(query.lowStock === "true"
      ? {
          AND: [
            { status: { in: ["LOW_STOCK", "OUT_OF_STOCK"] } },
            { quantity: { lte: prisma.inventoryItem.fields.minStockLevel } },
          ],
        }
      : {}),
  });

  const sortField = String(query.sortBy ?? "createdAt");
  const sortDir = query.sortDir === "asc" ? "asc" : "desc";
  const allowedSorts = ["name", "sku", "quantity", "unitCost", "status", "createdAt", "updatedAt"];
  const orderBy = allowedSorts.includes(sortField)
    ? { [sortField]: sortDir }
    : { createdAt: "desc" as const };

  const result = await paginate(prisma.inventoryItem, where, itemInclude, orderBy, { page, pageSize });
  return { ...result, items: result.items.map(serializeItem) };
}

export async function getItem(id: string, user: AuthUser) {
  const item = await prisma.inventoryItem.findUnique({ where: { id }, include: itemInclude });
  if (!item) throw new NotFoundError("Inventory item");
  assertAccess(user, item.departmentId);
  return serializeItem(item);
}

export function assertAccess(user: AuthUser, resourceDepartmentId: string | null | undefined) {
  if (user.role === "SUPER_ADMIN") return;
  if (!resourceDepartmentId || resourceDepartmentId !== user.departmentId) {
    throw new ForbiddenError("You do not have access to this department's data");
  }
}

export async function createItem(user: AuthUser, input: ItemCreateInput) {
  const departmentId =
    user.role === "SUPER_ADMIN" && input.departmentId
      ? input.departmentId
      : user.departmentId;

  if (!departmentId) {
    throw new AppError(422, "A department is required", "VALIDATION_ERROR");
  }

  const department = await prisma.department.findUnique({
    where: { id: departmentId },
    select: { id: true, status: true },
  });
  if (!department || department.status !== "ACTIVE") {
    throw new AppError(422, "Department does not exist or is inactive", "VALIDATION_ERROR");
  }

  const skuExists = await prisma.inventoryItem.findFirst({
    where: { sku: input.sku, departmentId },
  });
  if (skuExists) throw new ConflictError(`SKU "${input.sku}" already exists in this department`);

  if (input.serialNumber) {
    const serialExists = await prisma.inventoryItem.findFirst({
      where: { serialNumber: input.serialNumber, departmentId },
    });
    if (serialExists)
      throw new ConflictError(`Serial number "${input.serialNumber}" already exists in this department`);
  }

  const quantity = Math.max(0, input.quantity ?? 0);
  const status = computeInventoryStatus(quantity, input.minStockLevel ?? 0, "IN_STOCK");

  const item = await prisma.inventoryItem.create({
    data: {
      sku: input.sku,
      name: input.name,
      categoryId: input.categoryId ?? null,
      subcategory: input.subcategory ?? null,
      description: input.description ?? null,
      brand: input.brand ?? null,
      model: input.model ?? null,
      serialNumber: input.serialNumber ?? null,
      unit: input.unit ?? "pcs",
      quantity,
      minStockLevel: input.minStockLevel ?? 0,
      maxStockLevel: input.maxStockLevel ?? 0,
      unitCost: new Prisma.Decimal(input.unitCost ?? 0),
      supplierId: input.supplierId ?? null,
      locationId: input.locationId ?? null,
      departmentId,
      purchaseDate: input.purchaseDate ?? null,
      warrantyExpiry: input.warrantyExpiry ?? null,
      status: status as InventoryStatus,
      createdBy: user.id,
    },
    include: itemInclude,
  });

  if (quantity > 0) {
    await prisma.inventoryTransaction.create({
      data: {
        itemId: item.id,
        departmentId,
        type: "STOCK_IN",
        quantity,
        previousQuantity: 0,
        newQuantity: quantity,
        reason: "Initial stock",
        reference: "INITIAL",
        userId: user.id,
      },
    });
  }

  await recordAudit({
    userId: user.id,
    action: "CREATE",
    module: "inventory",
    recordId: item.id,
    newValue: { sku: item.sku, name: item.name, quantity },
  });

  return serializeItem(item);
}

type ItemUpdateInput = Partial<Omit<ItemCreateInput, "sku" | "departmentId">> & {
  sku?: string;
  departmentId?: string;
};

export async function updateItem(id: string, user: AuthUser, input: ItemUpdateInput) {
  const existing = await prisma.inventoryItem.findUnique({ where: { id } });
  if (!existing) throw new NotFoundError("Inventory item");
  assertAccess(user, existing.departmentId);

  if (input.sku && input.sku !== existing.sku) {
    const dup = await prisma.inventoryItem.findFirst({
      where: { sku: input.sku, departmentId: existing.departmentId },
    });
    if (dup) throw new ConflictError(`SKU "${input.sku}" already exists in this department`);
  }
  if (input.serialNumber && input.serialNumber !== existing.serialNumber) {
    const dup = await prisma.inventoryItem.findFirst({
      where: { serialNumber: input.serialNumber, departmentId: existing.departmentId },
    });
    if (dup)
      throw new ConflictError(`Serial number "${input.serialNumber}" already exists in this department`);
  }

  const quantity = input.quantity ?? existing.quantity;
  const minStock = input.minStockLevel ?? existing.minStockLevel;
  const status = computeInventoryStatus(
    quantity,
    minStock,
    existing.status
  );

  const item = await prisma.inventoryItem.update({
    where: { id },
    data: {
      ...(input.sku !== undefined ? { sku: input.sku } : {}),
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.categoryId !== undefined ? { categoryId: input.categoryId } : {}),
      ...(input.subcategory !== undefined ? { subcategory: input.subcategory } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.brand !== undefined ? { brand: input.brand } : {}),
      ...(input.model !== undefined ? { model: input.model } : {}),
      ...(input.serialNumber !== undefined ? { serialNumber: input.serialNumber } : {}),
      ...(input.unit !== undefined ? { unit: input.unit } : {}),
      ...(input.minStockLevel !== undefined ? { minStockLevel: input.minStockLevel } : {}),
      ...(input.maxStockLevel !== undefined ? { maxStockLevel: input.maxStockLevel } : {}),
      ...(input.unitCost !== undefined ? { unitCost: new Prisma.Decimal(input.unitCost) } : {}),
      ...(input.supplierId !== undefined ? { supplierId: input.supplierId } : {}),
      ...(input.locationId !== undefined ? { locationId: input.locationId } : {}),
      ...(input.purchaseDate !== undefined ? { purchaseDate: input.purchaseDate } : {}),
      ...(input.warrantyExpiry !== undefined ? { warrantyExpiry: input.warrantyExpiry } : {}),
      status: status as InventoryStatus,
      updatedBy: user.id,
    },
    include: itemInclude,
  });

  await recordAudit({
    userId: user.id,
    action: "UPDATE",
    module: "inventory",
    recordId: id,
    previousValue: {
      sku: existing.sku,
      name: existing.name,
      quantity: existing.quantity,
    },
    newValue: { sku: item.sku, name: item.name, quantity: item.quantity, status: item.status },
  });

  return serializeItem(item);
}

export async function deleteItem(id: string, user: AuthUser) {
  const existing = await prisma.inventoryItem.findUnique({
    where: { id },
    include: { transactions: { take: 1 }, requestItems: { take: 1 }, transferItems: { take: 1 } },
  });
  if (!existing) throw new NotFoundError("Inventory item");
  assertAccess(user, existing.departmentId);

  if (existing.transactions.length > 0 || existing.requestItems.length > 0 || existing.transferItems.length > 0) {
    throw new ConflictError(
      "This item has transaction history and cannot be deleted. Consider marking it discontinued instead."
    );
  }

  await prisma.inventoryItem.delete({ where: { id } });

  await recordAudit({
    userId: user.id,
    action: "DELETE",
    module: "inventory",
    recordId: id,
    previousValue: { sku: existing.sku, name: existing.name },
  });

  return { success: true };
}

/**
 * Atomically adjust stock. Every movement writes an InventoryTransaction row
 * inside the same DB transaction. Negative stock is never allowed.
 */
export async function adjustStock(
  itemId: string,
  user: AuthUser,
  input: {
    type: TransactionType;
    quantity: number;
    reason?: string;
    reference?: string;
    notes?: string;
    allowNegative?: boolean;
  }
) {
  const { type, quantity, allowNegative = false } = input;
  if (!Number.isInteger(quantity) || quantity <= 0) {
    throw new AppError(422, "Quantity must be a positive integer", "VALIDATION_ERROR");
  }

  const result = await prisma.$transaction(async (tx) => {
    const item = await tx.inventoryItem.findUnique({ where: { id: itemId } });
    if (!item) throw new NotFoundError("Inventory item");
    assertAccess(user, item.departmentId);

    const isOutbound = ["STOCK_OUT", "TRANSFER", "DAMAGED", "LOST"].includes(type);
    const previousQuantity = item.quantity;
    const newQuantity = isOutbound ? previousQuantity - quantity : previousQuantity + quantity;

    if (newQuantity < 0 && !allowNegative) {
      throw new AppError(
        422,
        `Insufficient stock: only ${previousQuantity} ${item.unit} available, requested ${quantity}`,
        "INSUFFICIENT_STOCK"
      );
    }

    const nextStatus = computeInventoryStatus(newQuantity, item.minStockLevel, item.status);

    const updated = await tx.inventoryItem.update({
      where: { id: itemId },
      data: {
        quantity: Math.max(0, newQuantity),
        status: nextStatus as InventoryStatus,
        updatedBy: user.id,
      },
    });

    await tx.inventoryTransaction.create({
      data: {
        itemId,
        departmentId: item.departmentId,
        type,
        quantity,
        previousQuantity,
        newQuantity: Math.max(0, newQuantity),
        reason: input.reason ?? null,
        reference: input.reference ?? null,
        notes: input.notes ?? null,
        userId: user.id,
      },
    });

    return { item: updated, previousQuantity, newQuantity: Math.max(0, newQuantity) };
  });

  await recordAudit({
    userId: user.id,
    action: type === "STOCK_IN" ? "STOCK_IN" : type === "STOCK_OUT" ? "STOCK_OUT" : "ADJUSTMENT",
    module: "inventory",
    recordId: itemId,
    previousValue: { quantity: result.previousQuantity },
    newValue: { quantity: result.newQuantity, type },
  });

  if (result.newQuantity <= result.item.minStockLevel) {
    await notifyDepartment(result.item.departmentId, {
      type: result.newQuantity === 0 ? "OUT_OF_STOCK" : "LOW_STOCK",
      title: result.newQuantity === 0 ? "Item out of stock" : "Item low on stock",
      message: `${result.item.name} is now ${result.newQuantity === 0 ? "out of stock" : `low on stock (${result.newQuantity} left)`}`,
      link: `/inventory/${result.item.id}`,
    });
  }

  return serializeItem(result.item);
}

export async function setManualStatus(itemId: string, user: AuthUser, status: InventoryStatus) {
  const item = await prisma.inventoryItem.findUnique({ where: { id: itemId } });
  if (!item) throw new NotFoundError("Inventory item");
  assertAccess(user, item.departmentId);

  const updated = await prisma.inventoryItem.update({
    where: { id: itemId },
    data: { status, updatedBy: user.id },
    include: itemInclude,
  });

  await recordAudit({
    userId: user.id,
    action: "UPDATE",
    module: "inventory",
    recordId: itemId,
    previousValue: { status: item.status },
    newValue: { status },
  });

  return serializeItem(updated);
}

export async function listTransactions(
  user: AuthUser,
  query: Record<string, unknown>
) {
  const { page, pageSize } = parsePagination(query);
  const scope = user.role === "SUPER_ADMIN"
    ? (query.departmentId ? String(query.departmentId) : null)
    : user.departmentId;

  const where: Prisma.InventoryTransactionWhereInput = {
    ...(scope ? { departmentId: scope } : {}),
    ...(query.type ? { type: String(query.type) as TransactionType } : {}),
    ...(query.itemId ? { itemId: String(query.itemId) } : {}),
    ...(query.userId ? { userId: String(query.userId) } : {}),
    ...(query.from ? { createdAt: { gte: new Date(String(query.from)) } } : {}),
    ...(query.to ? { createdAt: { lte: new Date(String(query.to)) } } : {}),
  };

  const result = await paginate(
    prisma.inventoryTransaction,
    where,
    {
      item: { select: { id: true, name: true, sku: true, unit: true } },
      department: { select: { id: true, name: true, code: true } },
      user: { select: { id: true, firstName: true, lastName: true } },
    },
    { createdAt: "desc" },
    { page, pageSize }
  );

  return result;
}