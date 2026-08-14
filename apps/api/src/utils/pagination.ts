import { Prisma } from "@prisma/client";

export interface PaginationParams {
  page: number;
  pageSize: number;
}

export interface ListResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export function parsePagination(query: Record<string, unknown>): PaginationParams {
  const page = Math.max(1, parseInt(String(query.page ?? "1"), 10) || 1);
  const pageSize = Math.min(
    100,
    Math.max(1, parseInt(String(query.pageSize ?? "10"), 10) || 10)
  );
  return { page, pageSize };
}

export function decimalToString(value: unknown): string | number {
  if (value === null || value === undefined) return 0;
  if (typeof value === "object" && "toNumber" in (value as any)) {
    return (value as any).toNumber();
  }
  return value as number;
}

/** Compute inventory status from quantity vs min stock. Manual statuses are preserved unless quantity hits zero. */
export function computeInventoryStatus(
  quantity: number,
  minStockLevel: number,
  currentStatus: string
): string {
  if (quantity <= 0) return "OUT_OF_STOCK";
  if (quantity <= minStockLevel) return "LOW_STOCK";
  if (currentStatus === "OUT_OF_STOCK" || currentStatus === "LOW_STOCK") return "IN_STOCK";
  return currentStatus;
}

export function buildWhereFromDepartment(
  departmentId: string | null,
  base: Prisma.InventoryItemWhereInput
): Prisma.InventoryItemWhereInput {
  return departmentId ? { ...base, departmentId } : base;
}

/** Generic paginated list helper used by several modules. */
export async function paginate<T>(
  model: {
    findMany: (args: any) => Promise<T[]>;
    count: (args: { where?: any }) => Promise<number>;
  },
  where: Record<string, unknown>,
  include: Record<string, unknown> | undefined,
  orderBy: Record<string, unknown> | Record<string, unknown>[],
  { page, pageSize }: PaginationParams
): Promise<ListResult<T>> {
  const [items, total] = await Promise.all([
    model.findMany({
      where,
      include,
      orderBy,
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    model.count({ where }),
  ]);
  return { items, total, page, pageSize };
}