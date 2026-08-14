import { Router } from "express";
import { z } from "zod";
import { authenticate, requireSuperAdmin } from "../middleware/auth.js";
import { validateBody } from "../middleware/validate.js";
import { sendPaginated, sendSuccess } from "../utils/response.js";
import { NotFoundError } from "../utils/errors.js";
import { categoryService, locationService, supplierService } from "../services/crud.service.js";
import { Request, Response } from "express";

function makeRouter(service: typeof categoryService, createSchema: z.ZodSchema, updateSchema: z.ZodSchema) {
  const router = Router();

  const list = async (req: Request, res: Response) => {
    const result = await service.list(req.user!, req.query);
    sendPaginated(res, result.items, result.total, result.page, result.pageSize);
  };
  const get = async (req: Request, res: Response) => sendSuccess(res, await service.get(req.params.id));
  const create = async (req: Request, res: Response) =>
    sendSuccess(res, await service.create(req.user!, req.body), 201);
  const update = async (req: Request, res: Response) =>
    sendSuccess(res, await service.update(req.params.id, req.user!, req.body));
  const deactivate = async (req: Request, res: Response) => {
    const { active } = req.params;
    if (active !== "true" && active !== "false") throw new NotFoundError("status");
    return sendSuccess(res, await service.deactivate(req.params.id, req.user!, active === "true"));
  };

  router.get("/", authenticate, list);
  router.get("/:id", authenticate, get);
  router.post("/", authenticate, requireSuperAdmin, validateBody(createSchema), create);
  router.put("/:id", authenticate, requireSuperAdmin, validateBody(updateSchema), update);
  router.patch("/:id/:active(active|inactive)", authenticate, requireSuperAdmin, deactivate);

  return router;
}

const baseCreate = z.object({
  name: z.string().min(1, "Name is required").max(150),
  description: z.string().max(1000).nullable().optional(),
});
const baseUpdate = baseCreate.partial().extend({ status: z.enum(["ACTIVE", "INACTIVE"]).optional() });

const supplierCreate = baseCreate.extend({
  contactPerson: z.string().max(150).nullable().optional(),
  email: z.string().email("A valid email is required").nullable().optional(),
  phone: z.string().max(50).nullable().optional(),
  address: z.string().max(500).nullable().optional(),
  taxNumber: z.string().max(100).nullable().optional(),
  notes: z.string().max(1000).nullable().optional(),
});
const supplierUpdate = supplierCreate.partial();

export const categoryRoutes = makeRouter(categoryService, baseCreate, baseUpdate);
export const locationRoutes = makeRouter(locationService, baseCreate, baseUpdate);
export const supplierRoutes = makeRouter(supplierService, supplierCreate, supplierUpdate);