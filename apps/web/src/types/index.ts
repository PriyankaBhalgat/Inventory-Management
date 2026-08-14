export type Role = "SUPER_ADMIN" | "DEPARTMENT_MANAGER" | "DEPARTMENT_USER";

export interface User {
  id: string;
  firstName: string;
  lastName: string;
  fullName: string;
  email: string;
  username: string;
  phone: string | null;
  employeeId: string | null;
  role: Role;
  status: "ACTIVE" | "INACTIVE" | "PENDING";
  departmentId: string | null;
  departmentName: string | null;
  departmentCode: string | null;
  profilePhoto: string | null;
  lastLoginAt: string | null;
  createdAt: string;
  mustChangePassword?: boolean;
}

export type InventoryStatus =
  | "IN_STOCK"
  | "LOW_STOCK"
  | "OUT_OF_STOCK"
  | "DAMAGED"
  | "UNDER_MAINTENANCE"
  | "DISCONTINUED";

export interface InventoryItem {
  id: string;
  sku: string;
  name: string;
  categoryId: string | null;
  subcategory: string | null;
  description: string | null;
  brand: string | null;
  model: string | null;
  serialNumber: string | null;
  unit: string;
  quantity: number;
  minStockLevel: number;
  maxStockLevel: number;
  unitCost: number;
  totalValue: number;
  supplierId: string | null;
  departmentId: string;
  locationId: string | null;
  purchaseDate: string | null;
  warrantyExpiry: string | null;
  status: InventoryStatus;
  createdAt: string;
  updatedAt: string;
  createdBy: string | null;
  updatedBy: string | null;
  department?: { id: string; name: string; code: string } | null;
  category?: { id: string; name: string } | null;
  supplier?: { id: string; name: string } | null;
  location?: { id: string; name: string } | null;
}

export type TransactionType =
  | "STOCK_IN"
  | "STOCK_OUT"
  | "TRANSFER"
  | "ADJUSTMENT"
  | "RETURN"
  | "DAMAGED"
  | "LOST";

export interface InventoryTransaction {
  id: string;
  itemId: string;
  departmentId: string;
  type: TransactionType;
  quantity: number;
  previousQuantity: number;
  newQuantity: number;
  reason: string | null;
  reference: string | null;
  notes: string | null;
  userId: string;
  createdAt: string;
  item?: { id: string; name: string; sku: string; unit: string } | null;
  department?: { id: string; name: string; code: string } | null;
  user?: { id: string; firstName: string; lastName: string } | null;
}

export type RequestStatus = "DRAFT" | "PENDING" | "APPROVED" | "REJECTED" | "FULFILLED" | "CANCELLED";
export type RequestType = "NEW_INVENTORY" | "ADDITIONAL_STOCK" | "REPLACEMENT" | "TRANSFER" | "CONSUMABLES";
export type RequestPriority = "LOW" | "MEDIUM" | "HIGH" | "URGENT";

export interface StockRequestItem {
  id: string;
  requestId: string;
  itemId: string | null;
  itemName: string;
  quantity: number;
  unit: string;
  item?: { id: string; name: string; sku: string; quantity: number; unit: string } | null;
}

export interface StockRequest {
  id: string;
  requestNumber: string;
  requesterId: string;
  departmentId: string;
  type: RequestType;
  reason: string | null;
  priority: RequestPriority;
  status: RequestStatus;
  approvedById: string | null;
  approvedAt: string | null;
  rejectionReason: string | null;
  fulfilledById: string | null;
  fulfilledAt: string | null;
  createdAt: string;
  updatedAt: string;
  requester?: { id: string; firstName: string; lastName: string } | null;
  department?: { id: string; name: string; code: string } | null;
  approvedBy?: { id: string; firstName: string; lastName: string } | null;
  items?: StockRequestItem[];
}

export type TransferStatus = "PENDING" | "APPROVED" | "REJECTED" | "IN_TRANSIT" | "RECEIVED" | "CANCELLED";

export interface TransferItem {
  id: string;
  transferId: string;
  itemId: string;
  quantity: number;
  item?: { id: string; name: string; sku: string; quantity: number; unit: string; departmentId: string } | null;
}

export interface Transfer {
  id: string;
  transferNumber: string;
  sourceDepartmentId: string;
  destinationDepartmentId: string;
  status: TransferStatus;
  reason: string | null;
  notes: string | null;
  createdById: string;
  approvedById: string | null;
  approvedAt: string | null;
  rejectionReason: string | null;
  receivedById: string | null;
  receivedAt: string | null;
  createdAt: string;
  updatedAt: string;
  sourceDepartment?: { id: string; name: string; code: string } | null;
  destinationDepartment?: { id: string; name: string; code: string } | null;
  createdBy?: { id: string; firstName: string; lastName: string } | null;
  approvedBy?: { id: string; firstName: string; lastName: string } | null;
  receivedBy?: { id: string; firstName: string; lastName: string } | null;
  items?: TransferItem[];
}

export type AssetStatus = "AVAILABLE" | "ASSIGNED" | "UNDER_MAINTENANCE" | "DAMAGED" | "LOST" | "RETIRED";
export type AssetCondition = "NEW" | "EXCELLENT" | "GOOD" | "FAIR" | "POOR";

export interface Asset {
  id: string;
  assetTag: string;
  serialNumber: string | null;
  itemId: string;
  departmentId: string;
  assignedToId: string | null;
  locationId: string | null;
  supplierId: string | null;
  purchaseDate: string | null;
  purchasePrice: number;
  warrantyExpiry: string | null;
  condition: AssetCondition;
  status: AssetStatus;
  notes: string | null;
  assignedAt: string | null;
  createdAt: string;
  item?: { id: string; name: string; sku: string } | null;
  department?: { id: string; name: string; code: string } | null;
  assignedTo?: { id: string; firstName: string; lastName: string; email: string } | null;
  location?: { id: string; name: string } | null;
  supplier?: { id: string; name: string } | null;
}

export interface Department {
  id: string;
  code: string;
  name: string;
  description: string | null;
  managerId: string | null;
  status: "ACTIVE" | "INACTIVE";
  createdAt: string;
  updatedAt: string;
  userCount?: number;
  inventoryCount?: number;
  manager?: { id: string; firstName: string; lastName: string } | null;
}

export interface Supplier {
  id: string;
  name: string;
  contactPerson: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  taxNumber: string | null;
  notes: string | null;
  status: "ACTIVE" | "INACTIVE";
  createdAt: string;
}

export interface Category {
  id: string;
  name: string;
  description: string | null;
  status: "ACTIVE" | "INACTIVE";
  createdAt: string;
}

export interface Location {
  id: string;
  name: string;
  description: string | null;
  status: "ACTIVE" | "INACTIVE";
  createdAt: string;
}

export interface Notification {
  id: string;
  userId: string;
  type: string;
  title: string;
  message: string;
  link: string | null;
  read: boolean;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  userId: string;
  action: string;
  module: string;
  recordId: string | null;
  previousValue: unknown;
  newValue: unknown;
  ipAddress: string | null;
  createdAt: string;
  user?: { id: string; firstName: string; lastName: string; email: string } | null;
}

export interface DashboardStats {
  totalItems: number;
  totalValue: number;
  lowStock: number;
  outOfStock: number;
  pendingRequests: number;
  recentTransactions: InventoryTransaction[];
  lowStockItems: InventoryItem[];
}

export interface ReportRow {
  [key: string]: unknown;
}

export interface ReportResult {
  type: string;
  generatedAt: string;
  departmentId?: string | null;
  summary?: Record<string, unknown>;
  rows: ReportRow[];
}