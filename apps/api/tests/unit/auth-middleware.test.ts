import { describe, expect, it } from "vitest";
import type { NextFunction, Request, Response } from "express";
import {
  assertDepartmentAccess,
  resolveDepartmentScope,
  requireRole,
  requireSuperAdmin,
  type AuthUser,
} from "../../src/middleware/auth.js";
import { ForbiddenError, UnauthorizedError } from "../../src/utils/errors.js";

function makeReq(overrides: Partial<Request> = {}): Request {
  return {
    headers: {},
    query: {},
    params: {},
    body: {},
    ip: "127.0.0.1",
    ...overrides,
  } as Request;
}

function makeUser(partial: Partial<AuthUser>): AuthUser {
  return {
    id: "user-1",
    email: "u@example.com",
    username: "u",
    role: "DEPARTMENT_USER",
    departmentId: "dept-it",
    ...partial,
  };
}

function captureNext() {
  let captured: unknown = null;
  const next = ((err: unknown = null) => {
    captured = err;
  }) as NextFunction;
  return { next, get: () => captured };
}

describe("requireRole", () => {
  it("allows a user with a matching role", () => {
    const req = makeReq();
    req.user = makeUser({ role: "DEPARTMENT_MANAGER" });
    const { next, get } = captureNext();
    requireRole("DEPARTMENT_MANAGER")(req, {} as Response, next);
    expect(get()).toBeNull();
  });

  it("rejects a user with a non-matching role", () => {
    const req = makeReq();
    req.user = makeUser({ role: "DEPARTMENT_USER" });
    const { next, get } = captureNext();
    requireRole("DEPARTMENT_MANAGER")(req, {} as Response, next);
    expect(get()).toBeInstanceOf(ForbiddenError);
  });

  it("rejects a request with no user", () => {
    const { next, get } = captureNext();
    requireRole("DEPARTMENT_MANAGER")(makeReq(), {} as Response, next);
    expect(get()).toBeInstanceOf(UnauthorizedError);
  });
});

describe("requireSuperAdmin", () => {
  it("allows super admin", () => {
    const req = makeReq();
    req.user = makeUser({ role: "SUPER_ADMIN", departmentId: null });
    const { next, get } = captureNext();
    requireSuperAdmin(req, {} as Response, next);
    expect(get()).toBeNull();
  });

  it("rejects department manager", () => {
    const req = makeReq();
    req.user = makeUser({ role: "DEPARTMENT_MANAGER" });
    const { next, get } = captureNext();
    requireSuperAdmin(req, {} as Response, next);
    expect(get()).toBeInstanceOf(ForbiddenError);
  });
});

describe("resolveDepartmentScope", () => {
  it("super admin without departmentId query sees all departments", () => {
    const req = makeReq();
    req.user = makeUser({ role: "SUPER_ADMIN", departmentId: null });
    const scope = resolveDepartmentScope(req);
    expect(scope).toEqual({ departmentId: null, scoped: false });
  });

  it("super admin with ?departmentId= scopes to that department", () => {
    const req = makeReq({ query: { departmentId: "dept-hr" } });
    req.user = makeUser({ role: "SUPER_ADMIN", departmentId: null });
    const scope = resolveDepartmentScope(req);
    expect(scope).toEqual({ departmentId: "dept-hr", scoped: true });
  });

  it("non-super-admin ignores client departmentId and uses token department", () => {
    const req = makeReq({ query: { departmentId: "dept-hr" } });
    req.user = makeUser({ role: "DEPARTMENT_MANAGER", departmentId: "dept-it" });
    const scope = resolveDepartmentScope(req);
    expect(scope).toEqual({ departmentId: "dept-it", scoped: true });
  });
});

describe("assertDepartmentAccess", () => {
  it("super admin bypasses department checks", () => {
    const req = makeReq();
    req.user = makeUser({ role: "SUPER_ADMIN", departmentId: null });
    expect(() => assertDepartmentAccess(req, "dept-other")).not.toThrow();
  });

  it("allows access to own department", () => {
    const req = makeReq();
    req.user = makeUser({ departmentId: "dept-it" });
    expect(() => assertDepartmentAccess(req, "dept-it")).not.toThrow();
  });

  it("throws when accessing another department's data", () => {
    const req = makeReq();
    req.user = makeUser({ departmentId: "dept-it" });
    expect(() => assertDepartmentAccess(req, "dept-hr")).toThrow(ForbiddenError);
  });

  it("throws when the resource has no department", () => {
    const req = makeReq();
    req.user = makeUser({ departmentId: "dept-it" });
    expect(() => assertDepartmentAccess(req, null)).toThrow(ForbiddenError);
  });
});