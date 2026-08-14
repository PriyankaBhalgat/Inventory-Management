import { Request, Response } from "express";
import * as departmentService from "../services/department.service.js";
import * as userService from "../services/user.service.js";
import { sendPaginated, sendSuccess } from "../utils/response.js";

export async function listDepartments(req: Request, res: Response) {
  const result = await departmentService.listDepartments(req.query);
  sendPaginated(res, result.items, result.total, result.page, result.pageSize);
}

export async function listAllDepartments(req: Request, res: Response) {
  sendSuccess(res, await departmentService.getAllDepartments());
}

export async function getDepartment(req: Request, res: Response) {
  sendSuccess(res, await departmentService.getDepartment(req.params.id));
}

export async function createDepartment(req: Request, res: Response) {
  sendSuccess(res, await departmentService.createDepartment(req.user!, req.body), 201);
}

export async function updateDepartment(req: Request, res: Response) {
  sendSuccess(res, await departmentService.updateDepartment(req.params.id, req.user!, req.body));
}

export async function setDepartmentStatus(req: Request, res: Response) {
  const { active } = req.params;
  sendSuccess(res, await departmentService.setDepartmentStatus(req.params.id, req.user!, active === "active"));
}

export async function listUsers(req: Request, res: Response) {
  const result = await userService.listUsers(req.query);
  sendPaginated(res, result.items, result.total, result.page, result.pageSize);
}

export async function getUser(req: Request, res: Response) {
  sendSuccess(res, await userService.getUser(req.params.id));
}

export async function createUser(req: Request, res: Response) {
  sendSuccess(res, await userService.createUser(req.user!, req.body), 201);
}

export async function updateUser(req: Request, res: Response) {
  sendSuccess(res, await userService.updateUser(req.user!, req.params.id, req.body));
}

export async function setUserStatus(req: Request, res: Response) {
  const { active } = req.params;
  sendSuccess(res, await userService.setUserStatus(req.user!, req.params.id, active === "active"));
}

export async function resetUserPassword(req: Request, res: Response) {
  sendSuccess(res, await userService.resetUserPassword(req.user!, req.params.id, req.body.newPassword));
}

export async function getManagerCandidates(req: Request, res: Response) {
  const departmentId = typeof req.query.departmentId === "string" ? req.query.departmentId : undefined;
  sendSuccess(res, await userService.getManagerCandidates(req.user!, departmentId));
}

export async function getDashboardStats(req: Request, res: Response) {
  sendSuccess(res, await userService.getDashboardStats(req.user!));
}