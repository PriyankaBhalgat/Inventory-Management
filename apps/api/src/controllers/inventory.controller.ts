import { Request, Response } from "express";
import * as inventoryService from "../services/inventory.service.js";
import { sendPaginated, sendSuccess } from "../utils/response.js";

export async function listItems(req: Request, res: Response) {
  const result = await inventoryService.listItems(req.user!, req.query);
  sendPaginated(res, result.items, result.total, result.page, result.pageSize);
}

export async function getItem(req: Request, res: Response) {
  const item = await inventoryService.getItem(req.params.id, req.user!);
  sendSuccess(res, item);
}

export async function createItem(req: Request, res: Response) {
  const item = await inventoryService.createItem(req.user!, req.body);
  sendSuccess(res, item, 201);
}

export async function updateItem(req: Request, res: Response) {
  const item = await inventoryService.updateItem(req.params.id, req.user!, req.body);
  sendSuccess(res, item);
}

export async function deleteItem(req: Request, res: Response) {
  const result = await inventoryService.deleteItem(req.params.id, req.user!);
  sendSuccess(res, result);
}

export async function stockIn(req: Request, res: Response) {
  const item = await inventoryService.adjustStock(req.params.id, req.user!, {
    type: "STOCK_IN",
    ...req.body,
  });
  sendSuccess(res, item);
}

export async function stockOut(req: Request, res: Response) {
  const item = await inventoryService.adjustStock(req.params.id, req.user!, {
    type: "STOCK_OUT",
    ...req.body,
  });
  sendSuccess(res, item);
}

export async function adjustStock(req: Request, res: Response) {
  const item = await inventoryService.adjustStock(req.params.id, req.user!, {
    type: "ADJUSTMENT",
    ...req.body,
  });
  sendSuccess(res, item);
}

export async function setStatus(req: Request, res: Response) {
  const item = await inventoryService.setManualStatus(req.params.id, req.user!, req.body.status);
  sendSuccess(res, item);
}

export async function listTransactions(req: Request, res: Response) {
  const result = await inventoryService.listTransactions(req.user!, req.query);
  sendPaginated(res, result.items, result.total, result.page, result.pageSize);
}