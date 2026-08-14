import { prisma } from "../lib/prisma.js";
import { AuditAction } from "@prisma/client";

export interface AuditParams {
  userId: string;
  action: AuditAction;
  module: string;
  recordId?: string | null;
  previousValue?: unknown;
  newValue?: unknown;
  ipAddress?: string;
}

export async function recordAudit(params: AuditParams): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        userId: params.userId,
        action: params.action,
        module: params.module,
        recordId: params.recordId ?? null,
        previousValue: params.previousValue === undefined ? undefined : (params.previousValue as object),
        newValue: params.newValue === undefined ? undefined : (params.newValue as object),
        ipAddress: params.ipAddress ?? null,
      },
    });
  } catch (err) {
    console.error("[AUDIT] failed to record:", err);
  }
}

export function describeValue(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}