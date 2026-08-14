import { Request, Response } from "express";
import * as requestService from "../services/request.service.js";
import { sendPaginated, sendSuccess } from "../utils/response.js";

export async function listRequests(req: Request, res: Response) {
  const result = await requestService.listRequests(req.user!, req.query);
  sendPaginated(res, result.items, result.total, result.page, result.pageSize);
}

export async function getRequest(req: Request, res: Response) {
  sendSuccess(res, await requestService.getRequest(req.params.id, req.user!));
}

export async function createRequest(req: Request, res: Response) {
  sendSuccess(res, await requestService.createRequest(req.user!, req.body), 201);
}

export async function submitRequest(req: Request, res: Response) {
  sendSuccess(res, await requestService.submitRequest(req.params.id, req.user!));
}

export async function approveRequest(req: Request, res: Response) {
  sendSuccess(res, await requestService.approveRequest(req.params.id, req.user!));
}

export async function rejectRequest(req: Request, res: Response) {
  sendSuccess(res, await requestService.rejectRequest(req.params.id, req.user!, req.body.rejectionReason));
}

export async function fulfillRequest(req: Request, res: Response) {
  sendSuccess(res, await requestService.fulfillRequest(req.params.id, req.user!));
}

export async function cancelRequest(req: Request, res: Response) {
  sendSuccess(res, await requestService.cancelRequest(req.params.id, req.user!));
}