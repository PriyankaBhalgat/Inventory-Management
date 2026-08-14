import { describe, expect, it } from "vitest";
import type { Response } from "express";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { sendError, sendPaginated, asyncHandler } from "../../src/utils/response.js";
import {
  AppError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
  ValidationError,
} from "../../src/utils/errors.js";

function makeRes(): Response & { body: unknown; statusCode: number } {
  const res = {
    statusCode: 200,
    body: undefined as unknown,
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(data: unknown) {
      this.body = data;
      return this;
    },
  };
  return res as unknown as Response & { body: unknown; statusCode: number };
}

describe("sendError", () => {
  it("maps AppError to its status code and shape", () => {
    const res = makeRes();
    sendError(res, new UnauthorizedError("Bad credentials"));
    expect(res.statusCode).toBe(401);
    expect(res.body).toEqual({
      success: false,
      code: "UNAUTHORIZED",
      message: "Bad credentials",
      details: undefined,
    });
  });

  it("maps ConflictError to 409", () => {
    const res = makeRes();
    sendError(res, new ConflictError("Duplicate SKU"));
    expect(res.statusCode).toBe(409);
  });

  it("maps NotFoundError to 404", () => {
    const res = makeRes();
    sendError(res, new NotFoundError("Item"));
    expect(res.statusCode).toBe(404);
  });

  it("maps ForbiddenError to 403", () => {
    const res = makeRes();
    sendError(res, new ForbiddenError());
    expect(res.statusCode).toBe(403);
  });

  it("maps ValidationError to 422 with details", () => {
    const res = makeRes();
    sendError(res, new ValidationError("Validation failed", { fieldErrors: { name: ["too short"] } }));
    expect(res.statusCode).toBe(422);
    expect((res.body as { details: unknown }).details).toBeDefined();
  });

  it("maps ZodError to 422 VALIDATION_ERROR", () => {
    const res = makeRes();
    const err = z.object({ name: z.string() }).safeParse({ name: 1 });
    sendError(res, (err as { error: unknown }).error);
    expect(res.statusCode).toBe(422);
    expect((res.body as { code: string }).code).toBe("VALIDATION_ERROR");
  });

  it("maps Prisma P2002 to 409 DUPLICATE", () => {
    const res = makeRes();
    const err = new Prisma.PrismaClientKnownRequestError("unique", {
      code: "P2002",
      clientVersion: "6.3.1",
    });
    sendError(res, err);
    expect(res.statusCode).toBe(409);
    expect((res.body as { code: string }).code).toBe("DUPLICATE");
  });

  it("maps Prisma P2025 to 404 NOT_FOUND", () => {
    const res = makeRes();
    const err = new Prisma.PrismaClientKnownRequestError("missing", {
      code: "P2025",
      clientVersion: "6.3.1",
    });
    sendError(res, err);
    expect(res.statusCode).toBe(404);
  });

  it("maps unknown errors to 500 INTERNAL_ERROR", () => {
    const res = makeRes();
    sendError(res, new Error("boom"));
    expect(res.statusCode).toBe(500);
    expect((res.body as { code: string }).code).toBe("INTERNAL_ERROR");
  });
});

describe("sendPaginated", () => {
  it("returns data with pagination meta", () => {
    const res = makeRes();
    sendPaginated(res, [{ id: "1" }], 25, 1, 10);
    expect(res.body).toEqual({
      success: true,
      data: [{ id: "1" }],
      meta: { total: 25, page: 1, pageSize: 10, totalPages: 3 },
    });
  });
});

describe("asyncHandler", () => {
  it("forwards successful results", async () => {
    const handler = asyncHandler(async (_req: unknown, res: Response) => {
      res.status(200).json({ ok: true });
    });
    const res = makeRes();
    await handler({}, res);
    expect(res.statusCode).toBe(200);
  });

  it("catches thrown errors into sendError", async () => {
    const handler = asyncHandler(async (_req: unknown, res: Response) => {
      throw new AppError(400, "nope", "BAD_REQUEST");
    });
    const res = makeRes();
    await handler({}, res);
    expect(res.statusCode).toBe(400);
    expect(res.body).toMatchObject({ success: false, code: "BAD_REQUEST" });
  });
});