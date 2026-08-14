import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type {
  AssetStatus,
  InventoryStatus,
  RequestPriority,
  RequestStatus,
  TransactionType,
  TransferStatus,
} from "@/types";

export function InventoryStatusBadge({ status, className }: { status: InventoryStatus; className?: string }) {
  const map: Record<InventoryStatus, { label: string; variant: "success" | "warning" | "destructive" | "muted" | "secondary" | "default" }> = {
    IN_STOCK: { label: "In Stock", variant: "success" },
    LOW_STOCK: { label: "Low Stock", variant: "warning" },
    OUT_OF_STOCK: { label: "Out of Stock", variant: "destructive" },
    DAMAGED: { label: "Damaged", variant: "destructive" },
    UNDER_MAINTENANCE: { label: "Under Maintenance", variant: "secondary" },
    DISCONTINUED: { label: "Discontinued", variant: "muted" },
  };
  const conf = map[status];
  return (
    <Badge variant={conf.variant} className={className}>
      {conf.label}
    </Badge>
  );
}

export function RequestStatusBadge({ status, className }: { status: RequestStatus; className?: string }) {
  const map: Record<RequestStatus, { label: string; variant: "success" | "warning" | "destructive" | "muted" | "secondary" | "default" }> = {
    DRAFT: { label: "Draft", variant: "secondary" },
    PENDING: { label: "Pending", variant: "warning" },
    APPROVED: { label: "Approved", variant: "default" },
    REJECTED: { label: "Rejected", variant: "destructive" },
    FULFILLED: { label: "Fulfilled", variant: "success" },
    CANCELLED: { label: "Cancelled", variant: "muted" },
  };
  const conf = map[status];
  return (
    <Badge variant={conf.variant} className={className}>
      {conf.label}
    </Badge>
  );
}

export function TransferStatusBadge({ status, className }: { status: TransferStatus; className?: string }) {
  const map: Record<TransferStatus, { label: string; variant: "success" | "warning" | "destructive" | "muted" | "secondary" | "default" }> = {
    PENDING: { label: "Pending", variant: "warning" },
    APPROVED: { label: "Approved", variant: "default" },
    REJECTED: { label: "Rejected", variant: "destructive" },
    IN_TRANSIT: { label: "In Transit", variant: "secondary" },
    RECEIVED: { label: "Received", variant: "success" },
    CANCELLED: { label: "Cancelled", variant: "muted" },
  };
  const conf = map[status];
  return (
    <Badge variant={conf.variant} className={className}>
      {conf.label}
    </Badge>
  );
}

export function AssetStatusBadge({ status, className }: { status: AssetStatus; className?: string }) {
  const map: Record<AssetStatus, { label: string; variant: "success" | "warning" | "destructive" | "muted" | "secondary" | "default" }> = {
    AVAILABLE: { label: "Available", variant: "success" },
    ASSIGNED: { label: "Assigned", variant: "default" },
    UNDER_MAINTENANCE: { label: "Under Maintenance", variant: "warning" },
    DAMAGED: { label: "Damaged", variant: "destructive" },
    LOST: { label: "Lost", variant: "destructive" },
    RETIRED: { label: "Retired", variant: "muted" },
  };
  const conf = map[status];
  return (
    <Badge variant={conf.variant} className={className}>
      {conf.label}
    </Badge>
  );
}

export function TransactionTypeBadge({ type, className }: { type: TransactionType; className?: string }) {
  const map: Record<TransactionType, { label: string; variant: "success" | "warning" | "destructive" | "muted" | "secondary" | "default" }> = {
    STOCK_IN: { label: "Stock In", variant: "success" },
    STOCK_OUT: { label: "Stock Out", variant: "warning" },
    TRANSFER: { label: "Transfer", variant: "default" },
    ADJUSTMENT: { label: "Adjustment", variant: "secondary" },
    RETURN: { label: "Return", variant: "default" },
    DAMAGED: { label: "Damaged", variant: "destructive" },
    LOST: { label: "Lost", variant: "destructive" },
  };
  const conf = map[type];
  return (
    <Badge variant={conf.variant} className={className}>
      {conf.label}
    </Badge>
  );
}

export function PriorityBadge({ priority, className }: { priority: RequestPriority; className?: string }) {
  const map: Record<RequestPriority, { label: string; variant: "success" | "warning" | "destructive" | "muted" | "secondary" | "default" }> = {
    LOW: { label: "Low", variant: "secondary" },
    MEDIUM: { label: "Medium", variant: "default" },
    HIGH: { label: "High", variant: "warning" },
    URGENT: { label: "Urgent", variant: "destructive" },
  };
  const conf = map[priority];
  return (
    <Badge variant={conf.variant} className={className}>
      {conf.label}
    </Badge>
  );
}

export function ActiveBadge({ active, label }: { active: boolean; label?: string }) {
  return active ? (
    <Badge variant="success">{label ?? "Active"}</Badge>
  ) : (
    <Badge variant="muted">{label ?? "Inactive"}</Badge>
  );
}

export function RoleBadge({ role, className }: { role: string; className?: string }) {
  const labels: Record<string, string> = {
    SUPER_ADMIN: "Super Admin",
    DEPARTMENT_MANAGER: "Manager",
    DEPARTMENT_USER: "User",
  };
  const variants: Record<string, string> = {
    SUPER_ADMIN: "destructive",
    DEPARTMENT_MANAGER: "default",
    DEPARTMENT_USER: "secondary",
  };
  return (
    <Badge variant={(variants[role] as "destructive" | "default" | "secondary") ?? "secondary"} className={cn(className)}>
      {labels[role] ?? role}
    </Badge>
  );
}