import { Router } from "express";
import { z } from "zod";
import * as controller from "../controllers/inventory.controller.js";
import { authenticate } from "../middleware/auth.js";
import { validateBody } from "../middleware/validate.js";

const router = Router();

const dateSchema = z.string().optional().refine((v) => !v || !isNaN(Date.parse(v)), {
  message: "Invalid date",
});

const createItemSchema = z
  .object({
    sku: z.string().min(1, "SKU is required").max(64),
    name: z.string().min(1, "Item name is required").max(200),
    categoryId: z.string().uuid().nullable().optional(),
    subcategory: z.string().max(100).nullable().optional(),
    description: z.string().max(2000).nullable().optional(),
    brand: z.string().max(100).nullable().optional(),
    model: z.string().max(100).nullable().optional(),
    serialNumber: z.string().max(100).nullable().optional(),
    unit: z.string().max(20).default("pcs"),
    quantity: z.number().int().min(0).max(1_000_000).default(0),
    minStockLevel: z.number().int().min(0).max(1_000_000).default(0),
    maxStockLevel: z.number().int().min(0).max(1_000_000).default(0),
    unitCost: z.number().min(0).max(1_000_000_000).default(0),
    supplierId: z.string().uuid().nullable().optional(),
    locationId: z.string().uuid().nullable().optional(),
    departmentId: z.string().uuid().nullable().optional(),
    purchaseDate: dateSchema,
    warrantyExpiry: dateSchema,
  })
  .refine((d) => d.maxStockLevel >= d.minStockLevel, {
    message: "Maximum stock level must be >= minimum stock level",
    path: ["maxStockLevel"],
  });

const updateItemSchema = z
  .object({
    sku: z.string().min(1, "SKU is required").max(64),
    name: z.string().min(1, "Item name is required").max(200),
    categoryId: z.string().uuid().nullable(),
    subcategory: z.string().max(100).nullable(),
    description: z.string().max(2000).nullable(),
    brand: z.string().max(100).nullable(),
    model: z.string().max(100).nullable(),
    serialNumber: z.string().max(100).nullable(),
    unit: z.string().max(20),
    quantity: z.number().int().min(0).max(1_000_000),
    minStockLevel: z.number().int().min(0).max(1_000_000),
    maxStockLevel: z.number().int().min(0).max(1_000_000),
    unitCost: z.number().min(0).max(1_000_000_000),
    supplierId: z.string().uuid().nullable(),
    locationId: z.string().uuid().nullable(),
    purchaseDate: dateSchema,
    warrantyExpiry: dateSchema,
  })
  .partial();

const movementSchema = z.object({
  quantity: z.number().int().min(1, "Quantity must be a positive integer").max(1_000_000),
  reason: z.string().max(500).optional(),
  reference: z.string().max(100).optional(),
  notes: z.string().max(1000).optional(),
  allowNegative: z.boolean().optional(),
});

const statusSchema = z.object({
  status: z.enum(["IN_STOCK", "LOW_STOCK", "OUT_OF_STOCK", "DAMAGED", "UNDER_MAINTENANCE", "DISCONTINUED"]),
});

router.get("/", authenticate, controller.listItems);
router.get("/transactions", authenticate, controller.listTransactions);
router.get("/:id", authenticate, controller.getItem);
router.post("/", authenticate, validateBody(createItemSchema), controller.createItem);
router.put("/:id", authenticate, validateBody(updateItemSchema), controller.updateItem);
router.delete("/:id", authenticate, controller.deleteItem);
router.post("/:id/stock-in", authenticate, validateBody(movementSchema), controller.stockIn);
router.post("/:id/stock-out", authenticate, validateBody(movementSchema), controller.stockOut);
router.post("/:id/adjust", authenticate, validateBody(movementSchema), controller.adjustStock);
router.patch("/:id/status", authenticate, validateBody(statusSchema), controller.setStatus);

export default router;