import { RequestPriority, RequestStatus, RequestType } from "@prisma/client";
import { prisma } from "../lib/prisma.js";
import { AppError, ForbiddenError, NotFoundError } from "../utils/errors.js";
import { paginate, parsePagination } from "../utils/pagination.js";
import { recordAudit } from "./audit.service.js";
import { notifyDepartmentManagers, notifyUser } from "./notification.service.js";
import { assertAccess } from "./inventory.service.js";
import { AuthUser } from "../middleware/auth.js";

const requestInclude = {
  requester: { select: { id: true, firstName: true, lastName: true } },
  department: { select: { id: true, name: true, code: true } },
  approvedBy: { select: { id: true, firstName: true, lastName: true } },
  fulfilledBy: { select: { id: true, firstName: true, lastName: true } },
  items: {
    include: {
      item: { select: { id: true, name: true, sku: true, quantity: true, unit: true } },
      category: { select: { id: true, name: true } },
    },
  },
} as const;

function nextRequestNumber(): string {
  return `REQ-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
}

export async function listRequests(user: AuthUser, query: Record<string, unknown>) {
  const { page, pageSize } = parsePagination(query);
  const scope = user.role === "SUPER_ADMIN"
    ? (query.departmentId ? String(query.departmentId) : null)
    : user.departmentId;

  const where: Record<string, unknown> = {
    ...(scope ? { departmentId: scope } : {}),
    ...(query.status ? { status: String(query.status) as RequestStatus } : {}),
    ...(query.type ? { type: String(query.type) as RequestType } : {}),
    ...(query.priority ? { priority: String(query.priority) as RequestPriority } : {}),
    ...(query.requesterId ? { requesterId: String(query.requesterId) } : {}),
    ...(query.search
      ? { OR: [{ requestNumber: { contains: String(query.search), mode: "insensitive" } }] }
      : {}),
    ...(query.from ? { createdAt: { gte: new Date(String(query.from)) } } : {}),
    ...(query.to ? { createdAt: { lte: new Date(String(query.to)) } } : {}),
  };

  const result = await paginate(prisma.stockRequest, where, requestInclude, { createdAt: "desc" }, { page, pageSize });
  return result;
}

export async function getRequest(id: string, user: AuthUser) {
  const request = await prisma.stockRequest.findUnique({ where: { id }, include: requestInclude });
  if (!request) throw new NotFoundError("Stock request");
  assertAccess(user, request.departmentId);
  return request;
}

export async function createRequest(
  user: AuthUser,
  input: {
    departmentId?: string | null;
    type: RequestType;
    reason?: string;
    priority?: RequestPriority;
    items: { itemId?: string | null; itemName: string; quantity: number; unit?: string }[];
  }
) {
  const departmentId =
    user.role === "SUPER_ADMIN" && input.departmentId ? input.departmentId : user.departmentId;
  if (!departmentId) throw new AppError(422, "A department is required", "VALIDATION_ERROR");

  if (!input.items || input.items.length === 0) {
    throw new AppError(422, "At least one item is required", "VALIDATION_ERROR");
  }
  for (const it of input.items) {
    if (!Number.isInteger(it.quantity) || it.quantity <= 0) {
      throw new AppError(422, "Item quantities must be positive integers", "VALIDATION_ERROR");
    }
  }

  const request = await prisma.stockRequest.create({
    data: {
      requestNumber: nextRequestNumber(),
      requesterId: user.id,
      departmentId,
      type: input.type,
      reason: input.reason ?? null,
      priority: input.priority ?? "MEDIUM",
      status: "DRAFT",
      items: {
        create: input.items.map((it) => ({
          itemId: it.itemId ?? null,
          itemName: it.itemName,
          quantity: it.quantity,
          unit: it.unit ?? "pcs",
        })),
      },
    },
    include: requestInclude,
  });

  await recordAudit({
    userId: user.id,
    action: "CREATE",
    module: "requests",
    recordId: request.id,
    newValue: { number: request.requestNumber, type: request.type, status: request.status },
  });

  return request;
}

export async function submitRequest(id: string, user: AuthUser) {
  const request = await prisma.stockRequest.findUnique({ where: { id } });
  if (!request) throw new NotFoundError("Stock request");
  assertAccess(user, request.departmentId);
  if (request.requesterId !== user.id && user.role !== "SUPER_ADMIN") {
    throw new ForbiddenError("Only the requester can submit this request");
  }
  if (request.status !== "DRAFT") {
    throw new AppError(422, "Only draft requests can be submitted", "VALIDATION_ERROR");
  }

  const updated = await prisma.stockRequest.update({
    where: { id },
    data: { status: "PENDING" },
    include: requestInclude,
  });

  await notifyDepartmentManagers(request.departmentId, {
    type: "NEW_REQUEST",
    title: "New stock request",
    message: `Request ${request.requestNumber} is pending approval`,
    link: `/requests/${request.id}`,
  });

  await recordAudit({
    userId: user.id,
    action: "UPDATE",
    module: "requests",
    recordId: id,
    previousValue: { status: "DRAFT" },
    newValue: { status: "PENDING" },
  });

  return updated;
}

export async function approveRequest(id: string, user: AuthUser) {
  const request = await prisma.stockRequest.findUnique({ where: { id }, include: { items: true } });
  if (!request) throw new NotFoundError("Stock request");
  assertAccess(user, request.departmentId);
  if (user.role === "DEPARTMENT_USER") {
    throw new ForbiddenError("Department users cannot approve requests");
  }
  if (request.status !== "PENDING") {
    throw new AppError(422, "Only pending requests can be approved", "VALIDATION_ERROR");
  }

  const updated = await prisma.stockRequest.update({
    where: { id },
    data: { status: "APPROVED", approvedById: user.id, approvedAt: new Date() },
    include: requestInclude,
  });

  await notifyUser({
    userId: request.requesterId,
    type: "REQUEST_APPROVED",
    title: "Request approved",
    message: `Your request ${request.requestNumber} was approved`,
    link: `/requests/${request.id}`,
  });

  await recordAudit({
    userId: user.id,
    action: "APPROVE",
    module: "requests",
    recordId: id,
    previousValue: { status: "PENDING" },
    newValue: { status: "APPROVED" },
  });

  return updated;
}

export async function rejectRequest(id: string, user: AuthUser, rejectionReason: string) {
  const request = await prisma.stockRequest.findUnique({ where: { id } });
  if (!request) throw new NotFoundError("Stock request");
  assertAccess(user, request.departmentId);
  if (user.role === "DEPARTMENT_USER") {
    throw new ForbiddenError("Department users cannot reject requests");
  }
  if (request.status !== "PENDING") {
    throw new AppError(422, "Only pending requests can be rejected", "VALIDATION_ERROR");
  }
  if (!rejectionReason?.trim()) {
    throw new AppError(422, "A rejection reason is required", "VALIDATION_ERROR");
  }

  const updated = await prisma.stockRequest.update({
    where: { id },
    data: { status: "REJECTED", approvedById: user.id, approvedAt: new Date(), rejectionReason },
    include: requestInclude,
  });

  await notifyUser({
    userId: request.requesterId,
    type: "REQUEST_REJECTED",
    title: "Request rejected",
    message: `Your request ${request.requestNumber} was rejected: ${rejectionReason}`,
    link: `/requests/${request.id}`,
  });

  await recordAudit({
    userId: user.id,
    action: "REJECT",
    module: "requests",
    recordId: id,
    previousValue: { status: "PENDING" },
    newValue: { status: "REJECTED", rejectionReason },
  });

  return updated;
}

/** Fulfill an approved request by stocking in the items. */
export async function fulfillRequest(id: string, user: AuthUser) {
  const request = await prisma.stockRequest.findUnique({ where: { id }, include: { items: true } });
  if (!request) throw new NotFoundError("Stock request");
  assertAccess(user, request.departmentId);
  if (request.status !== "APPROVED") {
    throw new AppError(422, "Only approved requests can be fulfilled", "VALIDATION_ERROR");
  }

  const result = await prisma.$transaction(async (tx) => {
    for (const reqItem of request.items) {
      if (!reqItem.itemId) continue;
      const item = await tx.inventoryItem.findUnique({ where: { id: reqItem.itemId } });
      if (!item) continue;
      await tx.inventoryItem.update({
        where: { id: item.id },
        data: {
          quantity: item.quantity + reqItem.quantity,
          updatedBy: user.id,
        },
      });
      await tx.inventoryTransaction.create({
        data: {
          itemId: item.id,
          departmentId: request.departmentId,
          type: "STOCK_IN",
          quantity: reqItem.quantity,
          previousQuantity: item.quantity,
          newQuantity: item.quantity + reqItem.quantity,
          reason: `Fulfilment of ${request.requestNumber}`,
          reference: request.requestNumber,
          userId: user.id,
        },
      });
    }

    return tx.stockRequest.update({
      where: { id },
      data: { status: "FULFILLED", fulfilledById: user.id, fulfilledAt: new Date() },
      include: requestInclude,
    });
  });

  await notifyUser({
    userId: request.requesterId,
    type: "SYSTEM",
    title: "Request fulfilled",
    message: `Your request ${request.requestNumber} has been fulfilled`,
    link: `/requests/${request.id}`,
  });

  await recordAudit({
    userId: user.id,
    action: "UPDATE",
    module: "requests",
    recordId: id,
    previousValue: { status: "APPROVED" },
    newValue: { status: "FULFILLED" },
  });

  return result;
}

export async function cancelRequest(id: string, user: AuthUser) {
  const request = await prisma.stockRequest.findUnique({ where: { id } });
  if (!request) throw new NotFoundError("Stock request");
  assertAccess(user, request.departmentId);
  if (request.requesterId !== user.id && user.role !== "SUPER_ADMIN") {
    throw new ForbiddenError("Only the requester can cancel this request");
  }
  if (!["DRAFT", "PENDING"].includes(request.status)) {
    throw new AppError(422, "Only draft or pending requests can be cancelled", "VALIDATION_ERROR");
  }

  const updated = await prisma.stockRequest.update({
    where: { id },
    data: { status: "CANCELLED" },
    include: requestInclude,
  });

  await recordAudit({
    userId: user.id,
    action: "UPDATE",
    module: "requests",
    recordId: id,
    previousValue: { status: request.status },
    newValue: { status: "CANCELLED" },
  });

  return updated;
}