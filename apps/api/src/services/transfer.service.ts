import { TransferStatus } from "@prisma/client";
import { prisma } from "../lib/prisma.js";
import { AppError, ForbiddenError, NotFoundError } from "../utils/errors.js";
import { paginate, parsePagination } from "../utils/pagination.js";
import { recordAudit } from "./audit.service.js";
import {
  notifyAllSuperAdmins,
  notifyDepartmentManagers,
  notifyUser,
} from "./notification.service.js";
import { assertAccess } from "./inventory.service.js";
import { computeInventoryStatus } from "../utils/pagination.js";
import { AuthUser } from "../middleware/auth.js";

const transferInclude = {
  sourceDepartment: { select: { id: true, name: true, code: true } },
  destinationDepartment: { select: { id: true, name: true, code: true } },
  createdBy: { select: { id: true, firstName: true, lastName: true } },
  approvedBy: { select: { id: true, firstName: true, lastName: true } },
  receivedBy: { select: { id: true, firstName: true, lastName: true } },
  items: {
    include: {
      item: {
        select: { id: true, name: true, sku: true, quantity: true, unit: true, departmentId: true },
      },
    },
  },
} as const;

function nextTransferNumber(): string {
  return `TRF-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
}

export async function listTransfers(user: AuthUser, query: Record<string, unknown>) {
  const { page, pageSize } = parsePagination(query);

  // A user can only see transfers where they are source or destination (or all for admin)
  const scoped = user.role !== "SUPER_ADMIN";
  const where: Record<string, unknown> = {
    ...(scoped
      ? {
          OR: [
            { sourceDepartmentId: user.departmentId ?? "never" },
            { destinationDepartmentId: user.departmentId ?? "never" },
          ],
        }
      : {}),
    ...(query.status ? { status: String(query.status) as TransferStatus } : {}),
    ...(query.sourceDepartmentId ? { sourceDepartmentId: String(query.sourceDepartmentId) } : {}),
    ...(query.destinationDepartmentId
      ? { destinationDepartmentId: String(query.destinationDepartmentId) }
      : {}),
    ...(query.from ? { createdAt: { gte: new Date(String(query.from)) } } : {}),
    ...(query.to ? { createdAt: { lte: new Date(String(query.to)) } } : {}),
  };

  const result = await paginate(prisma.transfer, where, transferInclude, { createdAt: "desc" }, { page, pageSize });
  return result;
}

export async function getTransfer(id: string, user: AuthUser) {
  const transfer = await prisma.transfer.findUnique({ where: { id }, include: transferInclude });
  if (!transfer) throw new NotFoundError("Transfer");
  assertTransferAccess(user, transfer);
  return transfer;
}

export function assertTransferAccess(
  user: AuthUser,
  transfer: { sourceDepartmentId: string; destinationDepartmentId: string }
) {
  if (user.role === "SUPER_ADMIN") return;
  if (
    transfer.sourceDepartmentId !== user.departmentId &&
    transfer.destinationDepartmentId !== user.departmentId
  ) {
    throw new ForbiddenError("You do not have access to this transfer");
  }
}

export async function createTransfer(
  user: AuthUser,
  input: {
    sourceDepartmentId?: string | null;
    destinationDepartmentId: string;
    reason?: string;
    notes?: string;
    items: { itemId: string; quantity: number }[];
  }
) {
  const sourceDepartmentId =
    user.role === "SUPER_ADMIN" && input.sourceDepartmentId
      ? input.sourceDepartmentId
      : user.departmentId;

  if (!sourceDepartmentId) {
    throw new AppError(422, "A source department is required", "VALIDATION_ERROR");
  }
  if (sourceDepartmentId === input.destinationDepartmentId) {
    throw new AppError(422, "Source and destination departments must be different", "VALIDATION_ERROR");
  }
  if (!input.items?.length) {
    throw new AppError(422, "At least one item is required", "VALIDATION_ERROR");
  }

  const destination = await prisma.department.findUnique({
    where: { id: input.destinationDepartmentId },
    select: { id: true, status: true },
  });
  if (!destination || destination.status !== "ACTIVE") {
    throw new AppError(422, "Destination department does not exist or is inactive", "VALIDATION_ERROR");
  }

  // Validate items belong to the source department and have sufficient stock
  for (const it of input.items) {
    if (!Number.isInteger(it.quantity) || it.quantity <= 0) {
      throw new AppError(422, "Transfer quantities must be positive integers", "VALIDATION_ERROR");
    }
    const item = await prisma.inventoryItem.findUnique({ where: { id: it.itemId } });
    if (!item) throw new NotFoundError("Inventory item");
    assertAccess(user, item.departmentId);
    if (item.departmentId !== sourceDepartmentId) {
      throw new ForbiddenError(`Item ${item.name} does not belong to the source department`);
    }
    if (item.quantity < it.quantity) {
      throw new AppError(
        422,
        `Insufficient stock for ${item.name}: only ${item.quantity} available, requested ${it.quantity}`,
        "INSUFFICIENT_STOCK"
      );
    }
  }

  const transfer = await prisma.transfer.create({
    data: {
      transferNumber: nextTransferNumber(),
      sourceDepartmentId,
      destinationDepartmentId: input.destinationDepartmentId,
      reason: input.reason ?? null,
      notes: input.notes ?? null,
      status: "PENDING",
      createdById: user.id,
      items: {
        create: input.items.map((it) => ({ itemId: it.itemId, quantity: it.quantity })),
      },
    },
    include: transferInclude,
  });

  await notifyDepartmentManagers(sourceDepartmentId, {
    type: "TRANSFER_CREATED",
    title: "New transfer request",
    message: `Transfer ${transfer.transferNumber} requires approval`,
    link: `/transfers/${transfer.id}`,
  });
  await notifyDepartmentManagers(input.destinationDepartmentId, {
    type: "TRANSFER_CREATED",
    title: "Incoming transfer",
    message: `Transfer ${transfer.transferNumber} was created for your department`,
    link: `/transfers/${transfer.id}`,
  });

  await recordAudit({
    userId: user.id,
    action: "TRANSFER",
    module: "transfers",
    recordId: transfer.id,
    newValue: {
      number: transfer.transferNumber,
      from: sourceDepartmentId,
      to: input.destinationDepartmentId,
      status: "PENDING",
    },
  });

  return transfer;
}

export async function approveTransfer(id: string, user: AuthUser) {
  const transfer = await prisma.transfer.findUnique({ where: { id }, include: { items: true } });
  if (!transfer) throw new NotFoundError("Transfer");
  assertTransferAccess(user, transfer);
  if (user.role === "DEPARTMENT_USER") {
    throw new ForbiddenError("Department users cannot approve transfers");
  }
  if (user.role === "DEPARTMENT_MANAGER" && transfer.sourceDepartmentId !== user.departmentId) {
    throw new ForbiddenError("Only the source department manager can approve this transfer");
  }
  if (transfer.status !== "PENDING") {
    throw new AppError(422, "Only pending transfers can be approved", "VALIDATION_ERROR");
  }

  // Re-validate stock at approval time
  for (const it of transfer.items) {
    const item = await prisma.inventoryItem.findUnique({ where: { id: it.itemId } });
    if (!item) throw new NotFoundError("Inventory item");
    if (item.departmentId !== transfer.sourceDepartmentId) {
      throw new AppError(422, `${item.name} no longer belongs to the source department`, "VALIDATION_ERROR");
    }
    if (item.quantity < it.quantity) {
      throw new AppError(
        422,
        `Insufficient stock for ${item.name} at approval time: only ${item.quantity} available`,
        "INSUFFICIENT_STOCK"
      );
    }
  }

  const updated = await prisma.transfer.update({
    where: { id },
    data: { status: "APPROVED", approvedById: user.id, approvedAt: new Date() },
    include: transferInclude,
  });

  await notifyDepartmentManagers(transfer.destinationDepartmentId, {
    type: "TRANSFER_APPROVED",
    title: "Transfer approved",
    message: `Transfer ${transfer.transferNumber} was approved and is ready to receive`,
    link: `/transfers/${transfer.id}`,
  });
  await notifyAllSuperAdmins({
    type: "TRANSFER_APPROVED",
    title: "Transfer approved",
    message: `Transfer ${transfer.transferNumber} was approved`,
    link: `/transfers/${transfer.id}`,
  });

  await recordAudit({
    userId: user.id,
    action: "APPROVE",
    module: "transfers",
    recordId: id,
    previousValue: { status: "PENDING" },
    newValue: { status: "APPROVED" },
  });

  return updated;
}

export async function rejectTransfer(id: string, user: AuthUser, rejectionReason: string) {
  const transfer = await prisma.transfer.findUnique({ where: { id } });
  if (!transfer) throw new NotFoundError("Transfer");
  assertTransferAccess(user, transfer);
  if (user.role === "DEPARTMENT_USER") {
    throw new ForbiddenError("Department users cannot reject transfers");
  }
  if (user.role === "DEPARTMENT_MANAGER" && transfer.sourceDepartmentId !== user.departmentId) {
    throw new ForbiddenError("Only the source department manager can reject this transfer");
  }
  if (transfer.status !== "PENDING") {
    throw new AppError(422, "Only pending transfers can be rejected", "VALIDATION_ERROR");
  }
  if (!rejectionReason?.trim()) {
    throw new AppError(422, "A rejection reason is required", "VALIDATION_ERROR");
  }

  const updated = await prisma.transfer.update({
    where: { id },
    data: { status: "REJECTED", approvedById: user.id, approvedAt: new Date(), rejectionReason },
    include: transferInclude,
  });

  await notifyDepartmentManagers(transfer.destinationDepartmentId, {
    type: "SYSTEM",
    title: "Transfer rejected",
    message: `Transfer ${transfer.transferNumber} was rejected: ${rejectionReason}`,
    link: `/transfers/${transfer.id}`,
  });

  await recordAudit({
    userId: user.id,
    action: "REJECT",
    module: "transfers",
    recordId: id,
    previousValue: { status: "PENDING" },
    newValue: { status: "REJECTED", rejectionReason },
  });

  return updated;
}

/**
 * Destination receives the transfer: stock moves atomically.
 * - Full quantity: item record moves to destination department.
 * - Partial quantity: source item reduced; a new item is created in destination.
 * Transactions are recorded on both sides. Never negative stock.
 */
export async function receiveTransfer(id: string, user: AuthUser) {
  const transfer = await prisma.transfer.findUnique({ where: { id }, include: { items: true } });
  if (!transfer) throw new NotFoundError("Transfer");
  assertTransferAccess(user, transfer);
  if (user.role === "DEPARTMENT_USER") {
    throw new ForbiddenError("Department users cannot receive transfers");
  }
  if (user.role === "DEPARTMENT_MANAGER" && transfer.destinationDepartmentId !== user.departmentId) {
    throw new ForbiddenError("Only the destination department manager can receive this transfer");
  }
  if (transfer.status !== "APPROVED") {
    throw new AppError(422, "Only approved transfers can be received", "VALIDATION_ERROR");
  }

  const result = await prisma.$transaction(async (tx) => {
    for (const trItem of transfer.items) {
      const item = await tx.inventoryItem.findUnique({ where: { id: trItem.itemId } });
      if (!item) throw new NotFoundError("Inventory item");

      if (item.departmentId !== transfer.sourceDepartmentId) {
        throw new AppError(422, `${item.name} no longer belongs to the source department`, "VALIDATION_ERROR");
      }

      if (trItem.quantity === item.quantity) {
        // Full transfer: move the record to the destination department
        await tx.inventoryItem.update({
          where: { id: item.id },
          data: {
            departmentId: transfer.destinationDepartmentId,
            updatedBy: user.id,
          },
        });
        await tx.inventoryTransaction.create({
          data: {
            itemId: item.id,
            departmentId: transfer.destinationDepartmentId,
            type: "TRANSFER",
            quantity: trItem.quantity,
            previousQuantity: item.quantity,
            newQuantity: item.quantity,
            reason: `Received from transfer ${transfer.transferNumber}`,
            reference: transfer.transferNumber,
            userId: user.id,
          },
        });
        await tx.inventoryTransaction.create({
          data: {
            itemId: item.id,
            departmentId: transfer.sourceDepartmentId,
            type: "TRANSFER",
            quantity: trItem.quantity,
            previousQuantity: item.quantity,
            newQuantity: 0,
            reason: `Transferred out to ${transfer.destinationDepartmentId}`,
            reference: transfer.transferNumber,
            userId: user.id,
          },
        });
      } else {
        // Partial transfer: reduce source, create new record in destination
        const sourceNewQty = item.quantity - trItem.quantity;
        await tx.inventoryItem.update({
          where: { id: item.id },
          data: {
            quantity: sourceNewQty,
            status: computeInventoryStatus(sourceNewQty, item.minStockLevel, item.status) as any,
            updatedBy: user.id,
          },
        });
        await tx.inventoryTransaction.create({
          data: {
            itemId: item.id,
            departmentId: transfer.sourceDepartmentId,
            type: "TRANSFER",
            quantity: trItem.quantity,
            previousQuantity: item.quantity,
            newQuantity: sourceNewQty,
            reason: `Transferred out (partial)`,
            reference: transfer.transferNumber,
            userId: user.id,
          },
        });

        await tx.inventoryItem.create({
          data: {
            sku: item.sku,
            name: item.name,
            categoryId: item.categoryId,
            subcategory: item.subcategory,
            description: item.description,
            brand: item.brand,
            model: item.model,
            serialNumber: item.serialNumber,
            unit: item.unit,
            quantity: trItem.quantity,
            minStockLevel: item.minStockLevel,
            maxStockLevel: item.maxStockLevel,
            unitCost: item.unitCost,
            supplierId: item.supplierId,
            locationId: item.locationId,
            departmentId: transfer.destinationDepartmentId,
            purchaseDate: item.purchaseDate,
            warrantyExpiry: item.warrantyExpiry,
            status: "IN_STOCK" as const,
            createdBy: user.id,
          },
        }).then(async (newItem) => {
          await tx.inventoryTransaction.create({
            data: {
              itemId: newItem.id,
              departmentId: transfer.destinationDepartmentId,
              type: "TRANSFER",
              quantity: trItem.quantity,
              previousQuantity: 0,
              newQuantity: trItem.quantity,
              reason: `Received from transfer ${transfer.transferNumber} (partial)`,
              reference: transfer.transferNumber,
              userId: user.id,
            },
          });
        });
      }
    }

    return tx.transfer.update({
      where: { id: transfer.id },
      data: { status: "RECEIVED", receivedById: user.id, receivedAt: new Date() },
      include: transferInclude,
    });
  });

  await notifyDepartmentManagers(transfer.sourceDepartmentId, {
    type: "TRANSFER_RECEIVED",
    title: "Transfer received",
    message: `Transfer ${transfer.transferNumber} was received by the destination department`,
    link: `/transfers/${transfer.id}`,
  });
  await notifyAllSuperAdmins({
    type: "TRANSFER_RECEIVED",
    title: "Transfer received",
    message: `Transfer ${transfer.transferNumber} was received`,
    link: `/transfers/${transfer.id}`,
  });

  await recordAudit({
    userId: user.id,
    action: "TRANSFER",
    module: "transfers",
    recordId: id,
    previousValue: { status: "APPROVED" },
    newValue: { status: "RECEIVED" },
  });

  return result;
}