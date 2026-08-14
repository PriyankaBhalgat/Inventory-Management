import { AssetCondition, AssetStatus, Prisma } from "@prisma/client";
import { prisma } from "../lib/prisma.js";
import { AppError, ConflictError, ForbiddenError, NotFoundError } from "../utils/errors.js";
import { decimalToString, paginate, parsePagination } from "../utils/pagination.js";
import { recordAudit } from "./audit.service.js";
import { notifyUser } from "./notification.service.js";
import { assertAccess } from "./inventory.service.js";
import { AuthUser } from "../middleware/auth.js";

const assetInclude = {
  item: { select: { id: true, name: true, sku: true } },
  department: { select: { id: true, name: true, code: true } },
  assignedTo: { select: { id: true, firstName: true, lastName: true, email: true } },
  location: { select: { id: true, name: true } },
  supplier: { select: { id: true, name: true } },
} satisfies Prisma.AssetInclude;

export function serializeAsset(asset: any) {
  return { ...asset, purchasePrice: decimalToString(asset.purchasePrice) };
}

export async function listAssets(user: AuthUser, query: Record<string, unknown>) {
  const { page, pageSize } = parsePagination(query);
  const scope = user.role === "SUPER_ADMIN"
    ? (query.departmentId ? String(query.departmentId) : null)
    : user.departmentId;

  const where: Prisma.AssetWhereInput = {
    ...(scope ? { departmentId: scope } : {}),
    ...(query.search
      ? {
          OR: [
            { assetTag: { contains: String(query.search), mode: "insensitive" as const } },
            { serialNumber: { contains: String(query.search), mode: "insensitive" as const } },
            { item: { name: { contains: String(query.search), mode: "insensitive" as const } } },
          ],
        }
      : {}),
    ...(query.status ? { status: String(query.status) as AssetStatus } : {}),
    ...(query.condition ? { condition: String(query.condition) as AssetCondition } : {}),
    ...(query.itemId ? { itemId: String(query.itemId) } : {}),
    ...(query.assignedToId ? { assignedToId: String(query.assignedToId) } : {}),
    ...(query.locationId ? { locationId: String(query.locationId) } : {}),
  };

  const result = await paginate(prisma.asset, where, assetInclude, { createdAt: "desc" }, { page, pageSize });
  return { ...result, items: result.items.map(serializeAsset) };
}

export async function getAsset(id: string, user: AuthUser) {
  const asset = await prisma.asset.findUnique({ where: { id }, include: assetInclude });
  if (!asset) throw new NotFoundError("Asset");
  assertAccess(user, asset.departmentId);
  return serializeAsset(asset);
}

export async function createAsset(
  user: AuthUser,
  input: {
    assetTag: string;
    serialNumber?: string | null;
    itemId: string;
    departmentId?: string | null;
    assignedToId?: string | null;
    locationId?: string | null;
    supplierId?: string | null;
    purchaseDate?: Date | null;
    purchasePrice?: number;
    warrantyExpiry?: Date | null;
    condition?: AssetCondition;
    notes?: string | null;
  }
) {
  const departmentId =
    user.role === "SUPER_ADMIN" && input.departmentId ? input.departmentId : user.departmentId;
  if (!departmentId) throw new AppError(422, "A department is required", "VALIDATION_ERROR");

  const item = await prisma.inventoryItem.findUnique({ where: { id: input.itemId } });
  if (!item) throw new NotFoundError("Inventory item");
  if (item.departmentId !== departmentId && user.role !== "SUPER_ADMIN") {
    throw new ForbiddenError("The item does not belong to this department");
  }

  const tagExists = await prisma.asset.findUnique({ where: { assetTag: input.assetTag } });
  if (tagExists) throw new ConflictError(`Asset tag "${input.assetTag}" already exists`);
  if (input.serialNumber) {
    const serialExists = await prisma.asset.findUnique({ where: { serialNumber: input.serialNumber } });
    if (serialExists) throw new ConflictError(`Serial number "${input.serialNumber}" already exists`);
  }

  if (input.assignedToId) {
    const assignee = await prisma.user.findUnique({ where: { id: input.assignedToId } });
    if (!assignee) throw new NotFoundError("Assigned user");
    if (assignee.departmentId !== departmentId && user.role !== "SUPER_ADMIN") {
      throw new ForbiddenError("The assignee must belong to this department");
    }
  }

  const asset = await prisma.asset.create({
    data: {
      assetTag: input.assetTag,
      serialNumber: input.serialNumber ?? null,
      itemId: input.itemId,
      departmentId,
      assignedToId: input.assignedToId ?? null,
      locationId: input.locationId ?? null,
      supplierId: input.supplierId ?? null,
      purchaseDate: input.purchaseDate ?? null,
      purchasePrice: new Prisma.Decimal(input.purchasePrice ?? 0),
      warrantyExpiry: input.warrantyExpiry ?? null,
      condition: input.condition ?? "GOOD",
      status: input.assignedToId ? "ASSIGNED" : "AVAILABLE",
      assignedAt: input.assignedToId ? new Date() : null,
      notes: input.notes ?? null,
      createdBy: user.id,
    },
    include: assetInclude,
  });

  await recordAudit({
    userId: user.id,
    action: "CREATE",
    module: "assets",
    recordId: asset.id,
    newValue: { assetTag: asset.assetTag, itemId: asset.itemId, departmentId },
  });

  return serializeAsset(asset);
}

export async function updateAsset(
  id: string,
  user: AuthUser,
  input: Partial<{
    assetTag: string;
    serialNumber: string | null;
    locationId: string | null;
    supplierId: string | null;
    purchaseDate: Date | null;
    purchasePrice: number;
    warrantyExpiry: Date | null;
    condition: AssetCondition;
    notes: string | null;
    assignedToId: string | null;
  }>
) {
  const existing = await prisma.asset.findUnique({ where: { id } });
  if (!existing) throw new NotFoundError("Asset");
  assertAccess(user, existing.departmentId);

  if (input.assetTag && input.assetTag !== existing.assetTag) {
    const dup = await prisma.asset.findUnique({ where: { assetTag: input.assetTag } });
    if (dup) throw new ConflictError(`Asset tag "${input.assetTag}" already exists`);
  }
  if (input.serialNumber && input.serialNumber !== existing.serialNumber) {
    const dup = await prisma.asset.findUnique({ where: { serialNumber: input.serialNumber } });
    if (dup) throw new ConflictError(`Serial number "${input.serialNumber}" already exists`);
  }

  const asset = await prisma.asset.update({
    where: { id },
    data: {
      ...(input.assetTag !== undefined ? { assetTag: input.assetTag } : {}),
      ...(input.serialNumber !== undefined ? { serialNumber: input.serialNumber } : {}),
      ...(input.locationId !== undefined ? { locationId: input.locationId } : {}),
      ...(input.supplierId !== undefined ? { supplierId: input.supplierId } : {}),
      ...(input.purchaseDate !== undefined ? { purchaseDate: input.purchaseDate } : {}),
      ...(input.purchasePrice !== undefined
        ? { purchasePrice: new Prisma.Decimal(input.purchasePrice) }
        : {}),
      ...(input.warrantyExpiry !== undefined ? { warrantyExpiry: input.warrantyExpiry } : {}),
      ...(input.condition !== undefined ? { condition: input.condition } : {}),
      ...(input.notes !== undefined ? { notes: input.notes } : {}),
      ...(input.assignedToId !== undefined
        ? {
            assignedToId: input.assignedToId,
            status: input.assignedToId ? ("ASSIGNED" as const) : ("AVAILABLE" as const),
            assignedAt: input.assignedToId ? new Date() : null,
          }
        : {}),
      updatedBy: user.id,
    },
    include: assetInclude,
  });

  await recordAudit({
    userId: user.id,
    action: "UPDATE",
    module: "assets",
    recordId: id,
    previousValue: { assetTag: existing.assetTag, status: existing.status },
    newValue: { assetTag: asset.assetTag, status: asset.status },
  });

  if (input.assignedToId && input.assignedToId !== existing.assignedToId) {
    await notifyUser({
      userId: input.assignedToId,
      type: "ASSET_ASSIGNED",
      title: "Asset assigned to you",
      message: `Asset ${asset.assetTag} (${asset.item?.name ?? ""}) has been assigned to you`,
      link: `/assets/${asset.id}`,
    });
  }

  return serializeAsset(asset);
}

export async function setAssetStatus(id: string, user: AuthUser, status: AssetStatus) {
  const existing = await prisma.asset.findUnique({ where: { id } });
  if (!existing) throw new NotFoundError("Asset");
  assertAccess(user, existing.departmentId);

  const asset = await prisma.asset.update({
    where: { id },
    data: { status, updatedBy: user.id },
    include: assetInclude,
  });

  await recordAudit({
    userId: user.id,
    action: "UPDATE",
    module: "assets",
    recordId: id,
    previousValue: { status: existing.status },
    newValue: { status },
  });

  return serializeAsset(asset);
}