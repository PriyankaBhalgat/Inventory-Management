import { Request, Response } from "express";
import { prisma } from "../lib/prisma.js";
import { generateReport, reportToCsv, resolveReportScope } from "../services/report.service.js";
import { recordAudit } from "../services/audit.service.js";
import { sendPaginated, sendSuccess } from "../utils/response.js";
import { parsePagination } from "../utils/pagination.js";
import { ForbiddenError } from "../utils/errors.js";

export async function runReport(req: Request, res: Response) {
  const result = await generateReport(req.user!, {
    type: req.query.type as any,
    departmentId: typeof req.query.departmentId === "string" ? req.query.departmentId : undefined,
    categoryId: typeof req.query.categoryId === "string" ? req.query.categoryId : undefined,
    status: typeof req.query.status === "string" ? req.query.status : undefined,
    from: typeof req.query.from === "string" ? req.query.from : undefined,
    to: typeof req.query.to === "string" ? req.query.to : undefined,
    supplierId: typeof req.query.supplierId === "string" ? req.query.supplierId : undefined,
  });

  await recordAudit({
    userId: req.user!.id,
    action: "EXPORT",
    module: "reports",
    newValue: { type: req.query.type, departmentId: resolveReportScope(req.user!, typeof req.query.departmentId === "string" ? req.query.departmentId : undefined) },
    ipAddress: req.ipAddress,
  });

  sendSuccess(res, result);
}

export async function runReportCsv(req: Request, res: Response) {
  const result = await generateReport(req.user!, {
    type: req.query.type as any,
    departmentId: typeof req.query.departmentId === "string" ? req.query.departmentId : undefined,
    categoryId: typeof req.query.categoryId === "string" ? req.query.categoryId : undefined,
    status: typeof req.query.status === "string" ? req.query.status : undefined,
    from: typeof req.query.from === "string" ? req.query.from : undefined,
    to: typeof req.query.to === "string" ? req.query.to : undefined,
    supplierId: typeof req.query.supplierId === "string" ? req.query.supplierId : undefined,
  });

  await recordAudit({
    userId: req.user!.id,
    action: "EXPORT",
    module: "reports",
    newValue: { type: req.query.type, format: "csv" },
    ipAddress: req.ipAddress,
  });

  const csv = reportToCsv(result as any);
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="report-${String(req.query.type ?? "export")}-${Date.now()}.csv"`
  );
  res.send(csv);
}

export async function listAuditLogs(req: Request, res: Response) {
  if (req.user!.role !== "SUPER_ADMIN") {
    throw new ForbiddenError("Only Super Admins can view audit logs");
  }
  const { page, pageSize } = parsePagination(req.query);
  const where: Record<string, unknown> = {
    ...(typeof req.query.module === "string" ? { module: req.query.module } : {}),
    ...(typeof req.query.action === "string" ? { action: req.query.action } : {}),
    ...(typeof req.query.userId === "string" ? { userId: req.query.userId } : {}),
    ...(req.query.from || req.query.to
      ? {
          createdAt: {
            ...(req.query.from ? { gte: new Date(String(req.query.from)) } : {}),
            ...(req.query.to ? { lte: new Date(String(req.query.to)) } : {}),
          },
        }
      : {}),
  };

  const [items, total] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      include: { user: { select: { id: true, firstName: true, lastName: true, email: true } } },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.auditLog.count({ where }),
  ]);

  sendPaginated(res, items, total, page, pageSize);
}

export async function listNotifications(req: Request, res: Response) {
  const { page, pageSize } = parsePagination(req.query);
  const where = { userId: req.user!.id };
  const [items, total] = await Promise.all([
    prisma.notification.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.notification.count({ where }),
  ]);
  sendPaginated(res, items, total, page, pageSize);
}

export async function unreadNotifications(req: Request, res: Response) {
  const count = await prisma.notification.count({
    where: { userId: req.user!.id, read: false },
  });
  sendSuccess(res, { count });
}

export async function markNotificationRead(req: Request, res: Response) {
  const result = await prisma.notification.updateMany({
    where: { id: req.params.id, userId: req.user!.id },
    data: { read: true },
  });
  sendSuccess(res, { updated: result.count });
}

export async function markAllNotificationsRead(req: Request, res: Response) {
  const result = await prisma.notification.updateMany({
    where: { userId: req.user!.id, read: false },
    data: { read: true },
  });
  sendSuccess(res, { updated: result.count });
}