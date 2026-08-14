import { Router } from "express";
import { z } from "zod";
import { authenticate } from "../middleware/auth.js";
import { validateQuery } from "../middleware/validate.js";
import * as controller from "../controllers/meta.controller.js";

const router = Router();

const reportQuery = z.object({
  type: z.enum([
    "inventory-summary",
    "department-inventory",
    "stock-movement",
    "low-stock",
    "out-of-stock",
    "purchase",
    "supplier",
    "asset",
    "stock-valuation",
    "transaction-history",
    "user-activity",
    "department-performance",
  ]),
  departmentId: z.string().uuid().optional(),
  categoryId: z.string().uuid().optional(),
  supplierId: z.string().uuid().optional(),
  status: z.string().optional(),
  from: z.string().optional(),
  to: z.string().optional(),
});

router.get("/reports", authenticate, validateQuery(reportQuery), controller.runReport);
router.get("/reports/export.csv", authenticate, validateQuery(reportQuery), controller.runReportCsv);

router.get("/audit-logs", authenticate, controller.listAuditLogs);

router.get("/notifications", authenticate, controller.listNotifications);
router.get("/notifications/unread-count", authenticate, controller.unreadNotifications);
router.post("/notifications/:id/read", authenticate, controller.markNotificationRead);
router.post("/notifications/read-all", authenticate, controller.markAllNotificationsRead);

export default router;