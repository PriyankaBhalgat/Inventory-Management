import { Router } from "express";
import { z } from "zod";
import * as controller from "../controllers/transfer.controller.js";
import { authenticate } from "../middleware/auth.js";
import { validateBody } from "../middleware/validate.js";

const router = Router();

const transferItemSchema = z.object({
  itemId: z.string().uuid(),
  quantity: z.number().int().min(1, "Quantity must be a positive integer").max(1_000_000),
});

const createTransferSchema = z.object({
  sourceDepartmentId: z.string().uuid().nullable().optional(),
  destinationDepartmentId: z.string().uuid(),
  reason: z.string().max(500).optional(),
  notes: z.string().max(1000).optional(),
  items: z.array(transferItemSchema).min(1, "At least one item is required").max(50),
});

const rejectSchema = z.object({
  rejectionReason: z.string().min(1, "Rejection reason is required").max(500),
});

router.get("/", authenticate, controller.listTransfers);
router.get("/:id", authenticate, controller.getTransfer);
router.post("/", authenticate, validateBody(createTransferSchema), controller.createTransfer);
router.post("/:id/approve", authenticate, controller.approveTransfer);
router.post("/:id/reject", authenticate, validateBody(rejectSchema), controller.rejectTransfer);
router.post("/:id/receive", authenticate, controller.receiveTransfer);

export default router;