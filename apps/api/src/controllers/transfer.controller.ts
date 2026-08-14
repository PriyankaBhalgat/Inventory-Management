import { Request, Response } from "express";
import * as transferService from "../services/transfer.service.js";
import { sendPaginated, sendSuccess } from "../utils/response.js";

export async function listTransfers(req: Request, res: Response) {
  const result = await transferService.listTransfers(req.user!, req.query);
  sendPaginated(res, result.items, result.total, result.page, result.pageSize);
}

export async function getTransfer(req: Request, res: Response) {
  sendSuccess(res, await transferService.getTransfer(req.params.id, req.user!));
}

export async function createTransfer(req: Request, res: Response) {
  sendSuccess(res, await transferService.createTransfer(req.user!, req.body), 201);
}

export async function approveTransfer(req: Request, res: Response) {
  sendSuccess(res, await transferService.approveTransfer(req.params.id, req.user!));
}

export async function rejectTransfer(req: Request, res: Response) {
  sendSuccess(res, await transferService.rejectTransfer(req.params.id, req.user!, req.body.rejectionReason));
}

export async function receiveTransfer(req: Request, res: Response) {
  sendSuccess(res, await transferService.receiveTransfer(req.params.id, req.user!));
}