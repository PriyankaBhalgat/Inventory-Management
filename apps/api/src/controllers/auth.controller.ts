import { Request, Response } from "express";
import * as authService from "../services/auth.service.js";
import { publicUser } from "../services/auth.service.js";
import { prisma } from "../lib/prisma.js";
import { NotFoundError } from "../utils/errors.js";
import { sendSuccess } from "../utils/response.js";

export async function login(req: Request, res: Response) {
  const { usernameOrEmail, password } = req.body;
  const result = await authService.login(usernameOrEmail, password, req.ipAddress);
  sendSuccess(res, result);
}

export async function logout(req: Request, res: Response) {
  const result = await authService.logout(req.user!.id, req.ipAddress);
  sendSuccess(res, result);
}

export async function me(req: Request, res: Response) {
  const user = await prisma.user.findUnique({
    where: { id: req.user!.id },
    include: { department: { select: { id: true, name: true, code: true } } },
  });
  if (!user) throw new NotFoundError("User");
  sendSuccess(res, { user: publicUser(user) });
}

export async function requestPasswordReset(req: Request, res: Response) {
  const result = await authService.requestPasswordReset(req.body.email, req.ipAddress);
  sendSuccess(res, result);
}

export async function changePassword(req: Request, res: Response) {
  const result = await authService.changePassword(
    req.user!.id,
    req.body.currentPassword,
    req.body.newPassword,
    req.ipAddress
  );
  sendSuccess(res, result);
}

export async function adminResetPassword(req: Request, res: Response) {
  const result = await authService.adminResetPassword(
    req.params.id,
    req.body.newPassword,
    req.user!.id,
    req.ipAddress
  );
  sendSuccess(res, result);
}