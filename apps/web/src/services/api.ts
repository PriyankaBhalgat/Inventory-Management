import { apiFetch, type Paginated, type ApiResponse } from "@/lib/api";
import type {
  Asset,
  AuditLog,
  Category,
  DashboardStats,
  Department,
  InventoryItem,
  InventoryTransaction,
  Location,
  Notification,
  ReportResult,
  StockRequest,
  Supplier,
  Transfer,
  User,
} from "@/types";

type Params = Record<string, unknown>;

export const inventoryApi = {
  list: (params: Params) => apiFetch<Paginated<InventoryItem>>("/inventory", { params }),
  get: (id: string) => apiFetch<ApiResponse<InventoryItem>>(`/inventory/${id}`),
  create: (body: unknown) => apiFetch<ApiResponse<InventoryItem>>("/inventory", { method: "POST", body }),
  update: (id: string, body: unknown) =>
    apiFetch<ApiResponse<InventoryItem>>(`/inventory/${id}`, { method: "PUT", body }),
  remove: (id: string) => apiFetch<ApiResponse<{ success: boolean }>>(`/inventory/${id}`, { method: "DELETE" }),
  stockIn: (id: string, body: unknown) =>
    apiFetch<ApiResponse<InventoryItem>>(`/inventory/${id}/stock-in`, { method: "POST", body }),
  stockOut: (id: string, body: unknown) =>
    apiFetch<ApiResponse<InventoryItem>>(`/inventory/${id}/stock-out`, { method: "POST", body }),
  adjust: (id: string, body: unknown) =>
    apiFetch<ApiResponse<InventoryItem>>(`/inventory/${id}/adjust`, { method: "POST", body }),
  setStatus: (id: string, status: string) =>
    apiFetch<ApiResponse<InventoryItem>>(`/inventory/${id}/status`, { method: "PATCH", body: { status } }),
  transactions: (params: Params) =>
    apiFetch<Paginated<InventoryTransaction>>("/inventory/transactions", { params }),
};

export const requestApi = {
  list: (params: Params) => apiFetch<Paginated<StockRequest>>("/requests", { params }),
  get: (id: string) => apiFetch<ApiResponse<StockRequest>>(`/requests/${id}`),
  create: (body: unknown) => apiFetch<ApiResponse<StockRequest>>("/requests", { method: "POST", body }),
  submit: (id: string) => apiFetch<ApiResponse<StockRequest>>(`/requests/${id}/submit`, { method: "POST" }),
  approve: (id: string) => apiFetch<ApiResponse<StockRequest>>(`/requests/${id}/approve`, { method: "POST" }),
  reject: (id: string, rejectionReason: string) =>
    apiFetch<ApiResponse<StockRequest>>(`/requests/${id}/reject`, { method: "POST", body: { rejectionReason } }),
  fulfill: (id: string) => apiFetch<ApiResponse<StockRequest>>(`/requests/${id}/fulfill`, { method: "POST" }),
  cancel: (id: string) => apiFetch<ApiResponse<StockRequest>>(`/requests/${id}/cancel`, { method: "POST" }),
};

export const transferApi = {
  list: (params: Params) => apiFetch<Paginated<Transfer>>("/transfers", { params }),
  get: (id: string) => apiFetch<ApiResponse<Transfer>>(`/transfers/${id}`),
  create: (body: unknown) => apiFetch<ApiResponse<Transfer>>("/transfers", { method: "POST", body }),
  approve: (id: string) => apiFetch<ApiResponse<Transfer>>(`/transfers/${id}/approve`, { method: "POST" }),
  reject: (id: string, rejectionReason: string) =>
    apiFetch<ApiResponse<Transfer>>(`/transfers/${id}/reject`, { method: "POST", body: { rejectionReason } }),
  receive: (id: string) => apiFetch<ApiResponse<Transfer>>(`/transfers/${id}/receive`, { method: "POST" }),
};

export const assetApi = {
  list: (params: Params) => apiFetch<Paginated<Asset>>("/assets", { params }),
  get: (id: string) => apiFetch<ApiResponse<Asset>>(`/assets/${id}`),
  create: (body: unknown) => apiFetch<ApiResponse<Asset>>("/assets", { method: "POST", body }),
  update: (id: string, body: unknown) => apiFetch<ApiResponse<Asset>>(`/assets/${id}`, { method: "PUT", body }),
  setStatus: (id: string, status: string) =>
    apiFetch<ApiResponse<Asset>>(`/assets/${id}/status`, { method: "PATCH", body: { status } }),
};

export const departmentApi = {
  list: (params: Params) => apiFetch<Paginated<Department>>("/departments", { params }),
  all: () => apiFetch<ApiResponse<Department[]>>("/departments/all"),
  get: (id: string) => apiFetch<ApiResponse<Department>>(`/departments/${id}`),
  create: (body: unknown) => apiFetch<ApiResponse<Department>>("/departments", { method: "POST", body }),
  update: (id: string, body: unknown) =>
    apiFetch<ApiResponse<Department>>(`/departments/${id}`, { method: "PUT", body }),
  setStatus: (id: string, active: boolean) =>
    apiFetch<ApiResponse<Department>>(`/departments/${id}/${active ? "active" : "inactive"}`, { method: "PATCH" }),
};

export const userApi = {
  list: (params: Params) => apiFetch<Paginated<User>>("/users", { params }),
  get: (id: string) => apiFetch<ApiResponse<User>>(`/users/${id}`),
  create: (body: unknown) => apiFetch<ApiResponse<User>>("/users", { method: "POST", body }),
  update: (id: string, body: unknown) => apiFetch<ApiResponse<User>>(`/users/${id}`, { method: "PUT", body }),
  setStatus: (id: string, active: boolean) =>
    apiFetch<ApiResponse<User>>(`/users/${id}/${active ? "active" : "inactive"}`, { method: "PATCH" }),
  resetPassword: (id: string, newPassword: string) =>
    apiFetch<ApiResponse<{ success: boolean }>>(`/users/${id}/reset-password`, {
      method: "POST",
      body: { newPassword },
    }),
  managerCandidates: (params: Params) =>
    apiFetch<ApiResponse<{ id: string; firstName: string; lastName: string; email: string }[]>>(
      "/manager-candidates",
      { params }
    ),
};

export const categoryApi = {
  list: (params: Params) => apiFetch<Paginated<Category>>("/categories", { params }),
  create: (body: unknown) => apiFetch<ApiResponse<Category>>("/categories", { method: "POST", body }),
  update: (id: string, body: unknown) =>
    apiFetch<ApiResponse<Category>>(`/categories/${id}`, { method: "PUT", body }),
  setStatus: (id: string, active: boolean) =>
    apiFetch<ApiResponse<Category>>(`/categories/${id}/${active ? "active" : "inactive"}`, { method: "PATCH" }),
};

export const locationApi = {
  list: (params: Params) => apiFetch<Paginated<Location>>("/locations", { params }),
  create: (body: unknown) => apiFetch<ApiResponse<Location>>("/locations", { method: "POST", body }),
  update: (id: string, body: unknown) =>
    apiFetch<ApiResponse<Location>>(`/locations/${id}`, { method: "PUT", body }),
  setStatus: (id: string, active: boolean) =>
    apiFetch<ApiResponse<Location>>(`/locations/${id}/${active ? "active" : "inactive"}`, { method: "PATCH" }),
};

export const supplierApi = {
  list: (params: Params) => apiFetch<Paginated<Supplier>>("/suppliers", { params }),
  create: (body: unknown) => apiFetch<ApiResponse<Supplier>>("/suppliers", { method: "POST", body }),
  update: (id: string, body: unknown) =>
    apiFetch<ApiResponse<Supplier>>(`/suppliers/${id}`, { method: "PUT", body }),
  setStatus: (id: string, active: boolean) =>
    apiFetch<ApiResponse<Supplier>>(`/suppliers/${id}/${active ? "active" : "inactive"}`, { method: "PATCH" }),
};

export const dashboardApi = {
  stats: () => apiFetch<ApiResponse<DashboardStats>>("/dashboard/stats"),
};

export const notificationApi = {
  list: (params: Params) => apiFetch<Paginated<Notification>>("/notifications", { params }),
  unreadCount: () => apiFetch<ApiResponse<{ count: number }>>("/notifications/unread-count"),
  markRead: (id: string) => apiFetch<ApiResponse<{ updated: number }>>(`/notifications/${id}/read`, { method: "POST" }),
  markAllRead: () => apiFetch<ApiResponse<{ updated: number }>>("/notifications/read-all", { method: "POST" }),
};

export const auditApi = {
  list: (params: Params) => apiFetch<Paginated<AuditLog>>("/audit-logs", { params }),
};

export const reportApi = {
  run: (params: Params) => apiFetch<ApiResponse<ReportResult>>("/reports", { params }),
};