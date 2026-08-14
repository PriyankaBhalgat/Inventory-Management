import { Router } from "express";
import { z } from "zod";
import { authenticate } from "../middleware/auth.js";
import { validateBody } from "../middleware/validate.js";
import { sendPaginated, sendSuccess } from "../utils/response.js";
import * as assetService from "../services/asset.service.js";
import { Request, Response } from "express";

const router = Router();

const dateSchema = z.string().optional().refine((v) => !v || !isNaN(Date.parse(v)), {
  message: "Invalid date",
});

const createAssetSchema = z.object({
  assetTag: z.string().min(1, "Asset tag is required").max(100),
  serialNumber: z.string().max(100).nullable().optional(),
  itemId: z.string().uuid(),
  departmentId: z.string().uuid().nullable().optional(),
  assignedToId: z.string().uuid().nullable().optional(),
  locationId: z.string().uuid().nullable().optional(),
  supplierId: z.string().uuid().nullable().optional(),
  purchaseDate: dateSchema,
  purchasePrice: z.number().min(0).default(0),
  warrantyExpiry: dateSchema,
  condition: z.enum(["NEW", "EXCELLENT", "GOOD", "FAIR", "POOR"]).default("GOOD"),
  notes: z.string().max(1000).nullable().optional(),
});

const updateAssetSchema = createAssetSchema.partial();

const statusSchema = z.object({
  status: z.enum(["AVAILABLE", "ASSIGNED", "UNDER_MAINTENANCE", "DAMAGED", "LOST", "RETIRED"]),
});

const list = async (req: Request, res: Response) => {
  const result = await assetService.listAssets(req.user!, req.query);
  sendPaginated(res, result.items, result.total, result.page, result.pageSize);
};
const get = async (req: Request, res: Response) =>
  sendSuccess(res, await assetService.getAsset(req.params.id, req.user!));
const create = async (req: Request, res: Response) =>
  sendSuccess(res, await assetService.createAsset(req.user!, req.body), 201);
const update = async (req: Request, res: Response) =>
  sendSuccess(res, await assetService.updateAsset(req.params.id, req.user!, req.body));
const setStatus = async (req: Request, res: Response) =>
  sendSuccess(res, await assetService.setAssetStatus(req.params.id, req.user!, req.body.status));

router.get("/", authenticate, list);
router.get("/:id", authenticate, get);
router.post("/", authenticate, validateBody(createAssetSchema), create);
router.put("/:id", authenticate, validateBody(updateAssetSchema), update);
router.patch("/:id/status", authenticate, validateBody(statusSchema), setStatus);

export default router;