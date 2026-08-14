import { prisma } from "../lib/prisma.js";
import { ConflictError, NotFoundError } from "../utils/errors.js";
import { paginate, parsePagination } from "../utils/pagination.js";
import { recordAudit } from "./audit.service.js";
import { AuthUser } from "../middleware/auth.js";

type CrudInput = {
  name: string;
  description?: string | null;
  status?: "ACTIVE" | "INACTIVE";
};

interface CrudModel {
  findMany(args: any): Promise<any[]>;
  count(args: { where?: any }): Promise<number>;
  findUnique(args: { where: any }): Promise<any>;
  findFirst(args: { where: any }): Promise<any>;
  create(args: { data: any }): Promise<any>;
  update(args: { where: any; data: any }): Promise<any>;
}

/** Generic CRUD for small reference tables (categories, locations, suppliers). */
export function createCrudService(model: "inventoryCategory" | "location" | "supplier", module: string) {
  const db = prisma[model] as unknown as CrudModel;

  const uniqueFields = ["name", "email", "taxNumber"] as const;

  return {
    async list(user: AuthUser, query: Record<string, unknown>) {
      const { page, pageSize } = parsePagination(query);
      const where: Record<string, unknown> = {
        ...(query.search
          ? {
              OR: [
                { name: { contains: String(query.search), mode: "insensitive" as const } },
                ...(model === "supplier"
                  ? [
                      { contactPerson: { contains: String(query.search), mode: "insensitive" as const } },
                      { email: { contains: String(query.search), mode: "insensitive" as const } },
                    ]
                  : []),
              ],
            }
          : {}),
        ...(query.status ? { status: String(query.status) } : {}),
      };
      const result = await paginate(db, where, undefined, { createdAt: "desc" }, { page, pageSize });
      return result;
    },

    async get(id: string) {
      const record = await db.findUnique({ where: { id } });
      if (!record) throw new NotFoundError(module === "inventoryCategory" ? "Category" : module);
      return record;
    },

    async create(user: AuthUser, input: CrudInput) {
      const existing = await db.findFirst({ where: { name: input.name } });
      if (existing) throw new ConflictError(`${module} with this name already exists`);

      const record = await db.create({
        data: { ...input, createdBy: user.id },
      });

      await recordAudit({
        userId: user.id,
        action: "CREATE",
        module,
        recordId: record.id,
        newValue: { name: record.name },
      });

      return record;
    },

    async update(id: string, user: AuthUser, input: Partial<CrudInput>) {
      const existing = await db.findUnique({ where: { id } });
      if (!existing) throw new NotFoundError(module);
      if (input.name && input.name !== existing.name) {
        const dup = await db.findFirst({ where: { name: input.name } });
        if (dup) throw new ConflictError(`${module} with this name already exists`);
      }

      const record = await db.update({
        where: { id },
        data: { ...input, updatedBy: user.id },
      });

      await recordAudit({
        userId: user.id,
        action: "UPDATE",
        module,
        recordId: id,
        previousValue: { name: existing.name },
        newValue: { name: record.name },
      });

      return record;
    },

    async deactivate(id: string, user: AuthUser, active: boolean) {
      const existing = await db.findUnique({ where: { id } });
      if (!existing) throw new NotFoundError(module);

      const record = await db.update({
        where: { id },
        data: { status: active ? "ACTIVE" : "INACTIVE", updatedBy: user.id },
      });

      await recordAudit({
        userId: user.id,
        action: "UPDATE",
        module,
        recordId: id,
        previousValue: { status: existing.status },
        newValue: { status: record.status },
      });

      return record;
    },
  };
}

export const categoryService = createCrudService("inventoryCategory", "categories");
export const locationService = createCrudService("location", "locations");
export const supplierService = createCrudService("supplier", "suppliers");