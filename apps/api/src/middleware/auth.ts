import { NextFunction, Request, Response } from "express";
import { prisma } from "../lib/prisma.js";
import { verifyToken } from "../lib/jwt.js";
import { ForbiddenError, UnauthorizedError } from "../utils/errors.js";
import { Role } from "@prisma/client";

export interface AuthUser {
  id: string;
  email: string;
  username: string;
  role: Role;
  departmentId: string | null;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthUser;
      ipAddress?: string;
    }
  }
}

export async function authenticate(req: Request, _res: Response, next: NextFunction) {
  try {
    const header = req.headers.authorization;
    if (!header || !header.startsWith("Bearer ")) {
      throw new UnauthorizedError("Authentication required");
    }

    const token = header.slice(7);
    let payload;
    try {
      payload = verifyToken(token);
    } catch {
      throw new UnauthorizedError("Invalid or expired token");
    }

    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      select: {
        id: true,
        email: true,
        username: true,
        role: true,
        departmentId: true,
        status: true,
      },
    });

    if (!user) throw new UnauthorizedError("Account no longer exists");
    if (user.status !== "ACTIVE") throw new ForbiddenError("Account is not active");

    req.user = {
      id: user.id,
      email: user.email,
      username: user.username,
      role: user.role,
      departmentId: user.departmentId,
    };
    req.ipAddress = req.ip || req.socket?.remoteAddress || undefined;
    next();
  } catch (err) {
    next(err);
  }
}

export function requireRole(...roles: Role[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) return next(new UnauthorizedError());
    if (!roles.includes(req.user.role)) {
      return next(new ForbiddenError("You do not have permission to access this resource"));
    }
    next();
  };
}

export function requireSuperAdmin(req: Request, _res: Response, next: NextFunction) {
  if (!req.user) return next(new UnauthorizedError());
  if (req.user.role !== "SUPER_ADMIN") {
    return next(new ForbiddenError("Super Admin access required"));
  }
  next();
}

/**
 * Resolves the effective department scope for the request.
 * - Super Admin: can pass ?departmentId= to scope to one department, else all.
 * - Everyone else: department is ALWAYS taken from the token, never from the client.
 */
export function resolveDepartmentScope(req: Request): { departmentId: string | null; scoped: boolean } {
  const user = req.user!;
  if (user.role === "SUPER_ADMIN") {
    const requested = req.query.departmentId;
    if (typeof requested === "string" && requested.length > 0) {
      return { departmentId: requested, scoped: true };
    }
    return { departmentId: null, scoped: false };
  }
  return { departmentId: user.departmentId, scoped: true };
}

/**
 * Verifies that a department-owned resource belongs to the caller's department.
 * Super Admin bypasses. Non-super-admins MUST match their token department.
 */
export function assertDepartmentAccess(
  req: Request,
  resourceDepartmentId: string | null | undefined
): void {
  const user = req.user!;
  if (user.role === "SUPER_ADMIN") return;
  if (!resourceDepartmentId || resourceDepartmentId !== user.departmentId) {
    throw new ForbiddenError("You do not have access to this department's data");
  }
}