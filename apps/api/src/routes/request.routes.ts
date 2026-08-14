import { Router } from "express";
import { z } from "zod";
import * as controller from "../controllers/request.controller.js";
import { authenticate } from "../middleware/auth.js";
import { validateBody } from "../middleware/validate.js";

const router = Router();

const requestItemSchema = z.object({
  itemId: z.string().uuid().nullable().optional(),
  itemName: z.string().min(1, "Item name is required").max(200),
  quantity: z.number().int().min(1, "Quantity must be a positive integer").max(1_000_000),
  unit: z.string().max(20).default("pcs"),
});

const createRequestSchema = z.object({
  departmentId: z.string().uuid().nullable().optional(),
  type: z.enum(["NEW_INVENTORY", "ADDITIONAL_STOCK", "REPLACEMENT", "TRANSFER", "CONSUMABLES"]),
  reason: z.string().max(1000).optional(),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]).default("MEDIUM"),
  items: z.array(requestItemSchema).min(1, "At least one item is required").max(50),
});

const rejectSchema = z.object({
  rejectionReason: z.string().min(1, "Rejection reason is required").max(500),
});

router.get("/", authenticate, controller.listRequests);
router.get("/:id", authenticate, controller.getRequest);
router.post("/", authenticate, validateBody(createRequestSchema), controller.createRequest);
router.post("/:id/submit", authenticate, controller.submitRequest);
router.post("/:id/approve", authenticate, controller.approveRequest);
router.post("/:id/reject", authenticate, validateBody(rejectSchema), controller.rejectRequest);
router.post("/:id/fulfill", authenticate, controller.fulfillRequest);
router.post("/:id/cancel", authenticate, controller.cancelRequest);

export default router;