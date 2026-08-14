import { describe, expect, it } from "vitest";
import type { NextFunction, Request, Response } from "express";
import { z } from "zod";
import { validate, validateBody, validateQuery } from "../../src/middleware/validate.js";
import { ValidationError } from "../../src/utils/errors.js";

function makeReq(overrides: Partial<Request> = {}): Request {
  return { headers: {}, query: {}, params: {}, body: {}, ...overrides } as Request;
}

function captureNext() {
  let captured: unknown = null;
  const next = ((err: unknown = null) => {
    captured = err;
  }) as NextFunction;
  return { next, get: () => captured };
}

describe("validateBody", () => {
  const schema = z.object({
    name: z.string().min(2),
    quantity: z.number().int().min(1),
  });

  it("passes valid bodies and attaches them to req", () => {
    const req = makeReq({ body: { name: "Laptop", quantity: 3 } }) as Request & { validatedBody: unknown };
    const { next, get } = captureNext();
    validateBody(schema)(req, {} as Response, next);
    expect(get()).toBeNull();
    expect(req.validatedBody).toEqual({ name: "Laptop", quantity: 3 });
  });

  it("fails invalid bodies with a ValidationError carrying details", () => {
    const req = makeReq({ body: { name: "X", quantity: -1 } });
    const { next, get } = captureNext();
    validateBody(schema)(req, {} as Response, next);
    const err = get();
    expect(err).toBeInstanceOf(ValidationError);
    expect((err as ValidationError).statusCode).toBe(422);
    expect((err as ValidationError).details).toBeDefined();
  });
});

describe("validateQuery", () => {
  const schema = z.object({ page: z.coerce.number().optional() });

  it("passes valid queries", () => {
    const req = makeReq({ query: { page: "2" } });
    const { next, get } = captureNext();
    validateQuery(schema)(req, {} as Response, next);
    expect(get()).toBeNull();
  });

  it("fails invalid queries", () => {
    const req = makeReq({ query: { page: "abc" } });
    const { next, get } = captureNext();
    validateQuery(schema)(req, {} as Response, next);
    expect(get()).toBeInstanceOf(ValidationError);
  });
});

describe("validate", () => {
  const schema = z.object({
    body: z.object({ name: z.string() }),
    query: z.object({}),
    params: z.object({ id: z.string() }),
  });

  it("validates body, query and params together", () => {
    const req = makeReq({ body: { name: "A" }, params: { id: "1" } });
    const { next, get } = captureNext();
    validate(schema)(req, {} as Response, next);
    expect(get()).toBeNull();
  });

  it("fails when any part is invalid", () => {
    const req = makeReq({ body: { name: 42 }, params: { id: "1" } });
    const { next, get } = captureNext();
    validate(schema)(req, {} as Response, next);
    expect(get()).toBeInstanceOf(ValidationError);
  });
});