"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Plus, ArrowDownToLine, ArrowUpFromLine, SlidersHorizontal, Pencil, Trash2 } from "lucide-react";
import { inventoryApi } from "@/services/api";
import { useAuthStore } from "@/lib/auth";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { DataTableToolbar } from "@/components/data-table-toolbar";
import { Pagination } from "@/components/pagination";
import { EmptyState } from "@/components/empty-state";
import { ErrorState } from "@/components/error-state";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { ItemFormDialog } from "@/features/inventory/item-form";
import { MovementDialog } from "@/features/inventory/movement-dialog";
import { InventoryStatusBadge } from "@/components/status-badges";
import { formatCurrency, formatNumber, getErrorMessage } from "@/lib/utils";
import type { InventoryItem } from "@/types";

export default function InventoryPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const isAdmin = user?.role === "SUPER_ADMIN";

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<InventoryItem | null>(null);
  const [movement, setMovement] = useState<{ item: InventoryItem; mode: "in" | "out" | "adjust" } | null>(null);
  const [statusFilter, setStatusFilter] = useState(searchParams.get("status") ?? "");
  const [deleting, setDeleting] = useState<InventoryItem | null>(null);

  const page = Math.max(1, Number(searchParams.get("page") ?? 1));
  const pageSize = Math.max(1, Number(searchParams.get("pageSize") ?? 10));
  const search = searchParams.get("search") ?? "";
  const lowStock = searchParams.get("lowStock") === "true";

  const params: Record<string, unknown> = {
    page,
    pageSize,
    search,
    status: statusFilter,
    lowStock: lowStock || undefined,
  };

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["inventory", params],
    queryFn: () => inventoryApi.list(params),
  });

  const updateParams = (patch: Record<string, unknown>) => {
    const next = new URLSearchParams(searchParams);
    Object.entries(patch).forEach(([key, value]) => {
      if (value === undefined || value === null || value === "") next.delete(key);
      else next.set(key, String(value));
    });
    next.set("page", "1");
    router.push(`?${next.toString()}`);
  };

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const openEdit = (item: InventoryItem) => {
    setEditing(item);
    setFormOpen(true);
  };

  const handleDelete = async (item: InventoryItem) => {
    try {
      await inventoryApi.remove(item.id);
      toast.success("Item deleted");
      queryClient.invalidateQueries({ queryKey: ["inventory"] });
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Inventory</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {isAdmin ? "All departments" : user?.departmentName} · {data ? formatNumber(data.meta.total) : "..."} items
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" /> Add item
        </Button>
      </div>

      <Card>
        <CardContent className="space-y-4 p-4">
          <DataTableToolbar
            search={search}
            searchPlaceholder="Search by name, SKU, brand, serial..."
            filters={
              <Select value={statusFilter} onValueChange={(v) => { setStatusFilter(v); updateParams({ status: v, lowStock: false }); }}>
                <SelectTrigger className="w-[160px]">
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All statuses</SelectItem>
                  <SelectItem value="IN_STOCK">In Stock</SelectItem>
                  <SelectItem value="LOW_STOCK">Low Stock</SelectItem>
                  <SelectItem value="OUT_OF_STOCK">Out of Stock</SelectItem>
                  <SelectItem value="DAMAGED">Damaged</SelectItem>
                  <SelectItem value="UNDER_MAINTENANCE">Under Maintenance</SelectItem>
                  <SelectItem value="DISCONTINUED">Discontinued</SelectItem>
                </SelectContent>
              </Select>
            }
          >
            <Badge variant={lowStock ? "warning" : "outline"} className="cursor-pointer" onClick={() => updateParams({ lowStock: lowStock ? undefined : true })}>
              ⚠ Low stock
            </Badge>
          </DataTableToolbar>

          {isLoading ? (
            <div className="space-y-2">
              {[...Array(8)].map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}
            </div>
          ) : error ? (
            <ErrorState message={getErrorMessage(error)} onRetry={() => refetch()} />
          ) : data?.data.length === 0 ? (
            <EmptyState
              title={lowStock ? "No low stock items" : "No inventory items"}
              description={lowStock ? "All items are above their minimum levels" : "Add your first item to get started"}
              icon={lowStock ? undefined : undefined}
              action={lowStock ? undefined : { label: "Add item", onClick: openCreate }}
            />
          ) : (
            <>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Item</TableHead>
                      <TableHead>Category</TableHead>
                      <TableHead>Department</TableHead>
                      <TableHead className="text-right">Quantity</TableHead>
                      <TableHead className="text-right">Unit cost</TableHead>
                      <TableHead className="text-right">Value</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data!.data.map((item) => (
                      <TableRow key={item.id} className="cursor-pointer" onClick={() => router.push(`/inventory/${item.id}`)}>
                        <TableCell>
                          <p className="font-medium">{item.name}</p>
                          <p className="text-xs text-muted-foreground">{item.sku}</p>
                        </TableCell>
                        <TableCell>
                          <p className="text-sm">{item.category?.name ?? "—"}</p>
                          {item.brand ? <p className="text-xs text-muted-foreground">{item.brand}</p> : null}
                        </TableCell>
                        <TableCell>
                          <Badge variant="secondary">{item.department?.code ?? "—"}</Badge>
                        </TableCell>
                        <TableCell className="text-right font-medium">
                          {formatNumber(item.quantity)} <span className="text-xs text-muted-foreground">{item.unit}</span>
                        </TableCell>
                        <TableCell className="text-right">{formatCurrency(item.unitCost)}</TableCell>
                        <TableCell className="text-right font-medium">{formatCurrency(item.totalValue)}</TableCell>
                        <TableCell><InventoryStatusBadge status={item.status} /></TableCell>
                        <TableCell>
                          <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
                            <Button variant="ghost" size="icon" title="Stock in" onClick={() => setMovement({ item, mode: "in" })}>
                              <ArrowDownToLine className="h-4 w-4 text-success" />
                            </Button>
                            <Button variant="ghost" size="icon" title="Stock out" onClick={() => setMovement({ item, mode: "out" })}>
                              <ArrowUpFromLine className="h-4 w-4 text-warning" />
                            </Button>
                            <Button variant="ghost" size="icon" title="Edit" onClick={() => openEdit(item)}>
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button variant="ghost" size="icon" title="Delete" onClick={() => setDeleting(item)}>
                              <Trash2 className="h-4 w-4 text-destructive" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <Pagination
                page={page}
                pageSize={pageSize}
                total={data!.meta.total}
                onPageChange={(p) => updateParams({ page: p })}
                onPageSizeChange={(s) => updateParams({ pageSize: s })}
              />
            </>
          )}
        </CardContent>
      </Card>

      <ItemFormDialog open={formOpen} onOpenChange={setFormOpen} item={editing} />
      <MovementDialog
        open={Boolean(movement)}
        onOpenChange={(o) => !o && setMovement(null)}
        item={movement?.item ?? null}
        mode={movement?.mode ?? "in"}
      />
      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={`Delete ${deleting?.name ?? "item"}?`}
        description="This action cannot be undone. Items with transaction history cannot be deleted."
        confirmLabel="Delete"
        destructive
        onConfirm={() => {
          if (deleting) return handleDelete(deleting);
        }}
      />
    </div>
  );
}