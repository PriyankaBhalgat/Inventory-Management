import { Prisma } from "@prisma/client";
import { prisma } from "../lib/prisma.js";
import { AuthUser } from "../middleware/auth.js";
import { decimalToString } from "../utils/pagination.js";

export type ReportType =
  | "inventory-summary"
  | "department-inventory"
  | "stock-movement"
  | "low-stock"
  | "out-of-stock"
  | "purchase"
  | "supplier"
  | "asset"
  | "stock-valuation"
  | "transaction-history"
  | "user-activity"
  | "department-performance";

interface ReportFilters {
  type: ReportType;
  departmentId?: string;
  categoryId?: string;
  status?: string;
  from?: string;
  to?: string;
  supplierId?: string;
}

export function resolveReportScope(user: AuthUser, departmentId?: string): string | null {
  if (user.role === "SUPER_ADMIN") return departmentId ?? null;
  return user.departmentId;
}

function dateRange(from?: string, to?: string) {
  const range: { gte?: Date; lte?: Date } = {};
  if (from && !isNaN(Date.parse(from))) range.gte = new Date(from);
  if (to && !isNaN(Date.parse(to))) range.lte = new Date(to);
  return Object.keys(range).length ? range : undefined;
}

export async function generateReport(user: AuthUser, filters: ReportFilters) {
  const departmentId = resolveReportScope(user, filters.departmentId);
  const deptWhere = departmentId ? { departmentId } : {};
  const range = dateRange(filters.from, filters.to);

  switch (filters.type) {
    case "inventory-summary": {
      const items = await prisma.inventoryItem.findMany({
        where: {
          ...deptWhere,
          ...(filters.categoryId ? { categoryId: filters.categoryId } : {}),
          ...(filters.status ? { status: filters.status as any } : {}),
        },
        include: {
          department: { select: { id: true, name: true, code: true } },
          category: { select: { id: true, name: true } },
        },
        orderBy: { name: "asc" },
      });
      return {
        type: filters.type,
        generatedAt: new Date().toISOString(),
        departmentId: departmentId ?? null,
        rows: items.map((i) => ({
          sku: i.sku,
          name: i.name,
          category: i.category?.name ?? null,
          department: i.department?.name ?? null,
          quantity: i.quantity,
          unit: i.unit,
          minStockLevel: i.minStockLevel,
          unitCost: decimalToString(i.unitCost),
          totalValue: Number(i.unitCost) * i.quantity,
          status: i.status,
        })),
      };
    }

    case "department-inventory": {
      const departments = await prisma.department.findMany({
        include: { _count: { select: { inventory: true, assets: true, users: true } } },
        orderBy: { name: "asc" },
      });
      return {
        type: filters.type,
        generatedAt: new Date().toISOString(),
        rows: departments.map((d) => ({
          code: d.code,
          name: d.name,
          status: d.status,
          items: d._count.inventory,
          assets: d._count.assets,
          users: d._count.users,
        })),
      };
    }

    case "stock-movement":
    case "transaction-history": {
      const transactions = await prisma.inventoryTransaction.findMany({
        where: {
          ...deptWhere,
          ...(range ? { createdAt: range } : {}),
          ...(filters.status ? { type: filters.status as any } : {}),
        },
        include: {
          item: { select: { name: true, sku: true, unit: true } },
          department: { select: { id: true, name: true, code: true } },
          user: { select: { id: true, firstName: true, lastName: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 5000,
      });
      return {
        type: filters.type,
        generatedAt: new Date().toISOString(),
        departmentId: departmentId ?? null,
        rows: transactions.map((t) => ({
          id: t.id,
          item: t.item?.name ?? null,
          sku: t.item?.sku ?? null,
          type: t.type,
          quantity: t.quantity,
          previousQuantity: t.previousQuantity,
          newQuantity: t.newQuantity,
          department: t.department?.name ?? null,
          user: t.user ? `${t.user.firstName} ${t.user.lastName}` : null,
          reference: t.reference,
          reason: t.reason,
          date: t.createdAt.toISOString(),
        })),
      };
    }

    case "low-stock":
    case "out-of-stock": {
      const status = filters.type === "low-stock" ? "LOW_STOCK" : "OUT_OF_STOCK";
      const items = await prisma.inventoryItem.findMany({
        where: { ...deptWhere, status },
        include: { department: { select: { name: true } } },
        orderBy: { quantity: "asc" },
      });
      return {
        type: filters.type,
        generatedAt: new Date().toISOString(),
        rows: items.map((i) => ({
          sku: i.sku,
          name: i.name,
          department: i.department?.name ?? null,
          quantity: i.quantity,
          minStockLevel: i.minStockLevel,
          unit: i.unit,
        })),
      };
    }

    case "purchase": {
      const items = await prisma.inventoryItem.findMany({
        where: {
          ...deptWhere,
          purchaseDate: range,
          ...(filters.supplierId ? { supplierId: filters.supplierId } : {}),
        },
        include: { supplier: { select: { name: true } }, department: { select: { name: true } } },
        orderBy: { purchaseDate: "desc" },
        take: 5000,
      });
      return {
        type: filters.type,
        generatedAt: new Date().toISOString(),
        rows: items.map((i) => ({
          sku: i.sku,
          name: i.name,
          supplier: i.supplier?.name ?? null,
          department: i.department?.name ?? null,
          quantity: i.quantity,
          unitCost: decimalToString(i.unitCost),
          totalValue: Number(i.unitCost) * i.quantity,
          purchaseDate: i.purchaseDate?.toISOString() ?? null,
          warrantyExpiry: i.warrantyExpiry?.toISOString() ?? null,
        })),
      };
    }

    case "supplier": {
      const suppliers = await prisma.supplier.findMany({
        where: filters.supplierId ? { id: filters.supplierId } : {},
        include: {
          items: {
            select: {
              id: true, sku: true, name: true, quantity: true, unitCost: true, departmentId: true,
            },
          },
          _count: { select: { items: true, assets: true } },
        },
        orderBy: { name: "asc" },
      });
      return {
        type: filters.type,
        generatedAt: new Date().toISOString(),
        rows: suppliers.map((s) => ({
          id: s.id,
          name: s.name,
          contactPerson: s.contactPerson,
          email: s.email,
          phone: s.phone,
          status: s.status,
          itemCount: s._count.items,
          assetCount: s._count.assets,
          inventoryValue: s.items.reduce((sum, i) => sum + Number(i.unitCost) * i.quantity, 0),
        })),
      };
    }

    case "asset": {
      const assets = await prisma.asset.findMany({
        where: {
          ...deptWhere,
          ...(filters.status ? { status: filters.status as any } : {}),
        },
        include: {
          item: { select: { name: true } },
          department: { select: { name: true } },
          assignedTo: { select: { firstName: true, lastName: true } },
          location: { select: { name: true } },
        },
        orderBy: { assetTag: "asc" },
      });
      return {
        type: filters.type,
        generatedAt: new Date().toISOString(),
        rows: assets.map((a) => ({
          assetTag: a.assetTag,
          serialNumber: a.serialNumber,
          item: a.item?.name ?? null,
          department: a.department?.name ?? null,
          assignedTo: a.assignedTo ? `${a.assignedTo.firstName} ${a.assignedTo.lastName}` : null,
          location: a.location?.name ?? null,
          condition: a.condition,
          status: a.status,
          purchasePrice: decimalToString(a.purchasePrice),
          purchaseDate: a.purchaseDate?.toISOString() ?? null,
          warrantyExpiry: a.warrantyExpiry?.toISOString() ?? null,
        })),
      };
    }

    case "stock-valuation": {
      const items = await prisma.inventoryItem.findMany({
        where: deptWhere,
        select: {
          id: true, sku: true, name: true, quantity: true, unitCost: true,
          department: { select: { name: true } },
          category: { select: { name: true } },
        },
        orderBy: { name: "asc" },
      });
      const valued = items.map((i) => ({
        sku: i.sku,
        name: i.name,
        department: i.department?.name ?? null,
        category: i.category?.name ?? null,
        quantity: i.quantity,
        unitCost: Number(i.unitCost),
        totalValue: Number(i.unitCost) * i.quantity,
      }));
      const totalValue = valued.reduce((sum, r) => sum + r.totalValue, 0);
      return {
        type: filters.type,
        generatedAt: new Date().toISOString(),
        departmentId: departmentId ?? null,
        summary: { items: valued.length, totalUnits: valued.reduce((s, r) => s + r.quantity, 0), totalValue },
        rows: valued,
      };
    }

    case "user-activity": {
      const logs = await prisma.auditLog.findMany({
        where: range ? { createdAt: range } : {},
        include: { user: { select: { firstName: true, lastName: true, departmentId: true } } },
        orderBy: { createdAt: "desc" },
        take: 5000,
      });
      const scopedLogs = departmentId
        ? logs.filter((l) => l.user?.departmentId === departmentId)
        : logs;
      return {
        type: filters.type,
        generatedAt: new Date().toISOString(),
        departmentId: departmentId ?? null,
        rows: scopedLogs.map((l) => ({
          user: l.user ? `${l.user.firstName} ${l.user.lastName}` : null,
          action: l.action,
          module: l.module,
          recordId: l.recordId,
          ipAddress: l.ipAddress,
          date: l.createdAt.toISOString(),
        })),
      };
    }

    case "department-performance": {
      const departments = await prisma.department.findMany({
        where: departmentId ? { id: departmentId } : {},
        select: {
          id: true, code: true, name: true, status: true,
          _count: { select: { inventory: true, requests: true, transactions: true } },
        },
      });
      const rows = [];
      for (const d of departments) {
        const [requests, fulfilled, value] = await Promise.all([
          prisma.stockRequest.count({ where: { departmentId: d.id } }),
          prisma.stockRequest.count({ where: { departmentId: d.id, status: "FULFILLED" } }),
          prisma.$queryRaw<{ total: unknown }[]>`
            SELECT COALESCE(SUM("quantity" * "unitCost"), 0) AS total
            FROM "InventoryItem" WHERE "departmentId" = ${d.id}::uuid
          `.then((r) => Number(r[0]?.total ?? 0)),
        ]);
        rows.push({
          code: d.code,
          name: d.name,
          status: d.status,
          items: d._count.inventory,
          transactions: d._count.transactions,
          requests,
          fulfilledRequests: fulfilled,
          fulfillmentRate: requests > 0 ? Math.round((fulfilled / requests) * 100) : 0,
          inventoryValue: value,
        });
      }
      return {
        type: filters.type,
        generatedAt: new Date().toISOString(),
        departmentId: departmentId ?? null,
        rows,
      };
    }

    default:
      throw new Error("Unknown report type");
  }
}

export function reportToCsv(report: { rows: Record<string, unknown>[] }): string {
  if (!report.rows.length) return "";
  const headers = Object.keys(report.rows[0]);
  const escape = (v: unknown) => {
    const s = v === null || v === undefined ? "" : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [
    headers.join(","),
    ...report.rows.map((row) => headers.map((h) => escape(row[h])).join(",")),
  ];
  return lines.join("\n");
}