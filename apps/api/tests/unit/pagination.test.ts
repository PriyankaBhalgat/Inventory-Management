import { describe, expect, it } from "vitest";
import {
  parsePagination,
  computeInventoryStatus,
  buildWhereFromDepartment,
  decimalToString,
} from "../../src/utils/pagination.js";

describe("parsePagination", () => {
  it("defaults to page 1, pageSize 10", () => {
    expect(parsePagination({})).toEqual({ page: 1, pageSize: 10 });
  });

  it("parses valid values", () => {
    expect(parsePagination({ page: "3", pageSize: "25" })).toEqual({ page: 3, pageSize: 25 });
  });

  it("clamps pageSize to max 100", () => {
    expect(parsePagination({ pageSize: "500" })).toEqual({ page: 1, pageSize: 100 });
  });

  it("falls back on garbage input and clamps negatives", () => {
    expect(parsePagination({ page: "abc", pageSize: "-5" })).toEqual({ page: 1, pageSize: 1 });
  });
});

describe("computeInventoryStatus", () => {
  it("out of stock at zero quantity regardless of manual status", () => {
    expect(computeInventoryStatus(0, 5, "IN_STOCK")).toBe("OUT_OF_STOCK");
    expect(computeInventoryStatus(0, 5, "DAMAGED")).toBe("OUT_OF_STOCK");
  });

  it("low stock at or below minimum", () => {
    expect(computeInventoryStatus(5, 5, "IN_STOCK")).toBe("LOW_STOCK");
    expect(computeInventoryStatus(3, 5, "IN_STOCK")).toBe("LOW_STOCK");
  });

  it("recovers to IN_STOCK when restocked above minimum", () => {
    expect(computeInventoryStatus(10, 5, "LOW_STOCK")).toBe("IN_STOCK");
    expect(computeInventoryStatus(10, 5, "OUT_OF_STOCK")).toBe("IN_STOCK");
  });

  it("preserves manual statuses (damaged, discontinued) above minimum", () => {
    expect(computeInventoryStatus(10, 5, "DAMAGED")).toBe("DAMAGED");
    expect(computeInventoryStatus(10, 5, "DISCONTINUED")).toBe("DISCONTINUED");
  });
});

describe("buildWhereFromDepartment", () => {
  it("adds departmentId filter when scoped", () => {
    const where = buildWhereFromDepartment("dept-it", { status: "IN_STOCK" });
    expect(where).toEqual({ status: "IN_STOCK", departmentId: "dept-it" });
  });

  it("leaves where unchanged for super admin scope", () => {
    const where = buildWhereFromDepartment(null, { status: "IN_STOCK" });
    expect(where).toEqual({ status: "IN_STOCK" });
  });
});

describe("decimalToString", () => {
  it("returns 0 for null/undefined", () => {
    expect(decimalToString(null)).toBe(0);
    expect(decimalToString(undefined)).toBe(0);
  });

  it("converts Prisma Decimal-like objects via toNumber", () => {
    expect(decimalToString({ toNumber: () => 12.5 })).toBe(12.5);
  });

  it("passes plain numbers through", () => {
    expect(decimalToString(7)).toBe(7);
  });
});