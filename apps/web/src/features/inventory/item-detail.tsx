"use client";

import { useParams, useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ArrowDownToLine, ArrowUpFromLine, Pencil, SlidersHorizontal } from "lucide-react";
import { useState } from "react";
import { inventoryApi } from "@/services/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/error-state";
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { InventoryStatusBadge, TransactionTypeBadge } from "@/components/status-badges";
import { formatCurrency, formatDate, formatDateTime, formatNumber, getErrorMessage } from "@/lib/utils";
import { ItemFormDialog } from "@/features/inventory/item-form";
import { MovementDialog } from "@/features/inventory/movement-dialog";
import type { InventoryItem } from "@/types";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";

export function ItemDetailContent() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [movement, setMovement] = useState<{ item: InventoryItem; mode: "in" | "out" | "adjust" } | null>(null);
  const [statusDialog, setStatusDialog] = useState(false);
  const [status, setStatus] = useState("");

  const { data: itemRes, isLoading, error, refetch } = useQuery({
    queryKey: ["inventory", params.id],
    queryFn: () => inventoryApi.get(params.id),
  });

  const { data: txns } = useQuery({
    queryKey: ["transactions", params.id],
    queryFn: () => inventoryApi.transactions({ itemId: params.id, pageSize: 50 }),
  });

  const item = itemRes?.data;

  const changeStatus = async () => {
    if (!item || !status) return;
    try {
      await inventoryApi.setStatus(item.id, status);
      toast.success("Status updated");
      queryClient.invalidateQueries({ queryKey: ["inventory", item.id] });
      setStatusDialog(false);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-64" />
        <div className="grid gap-4 lg:grid-cols-3">
          <Skeleton className="h-48" />
          <Skeleton className="h-48" />
          <Skeleton className="h-48" />
        </div>
      </div>
    );
  }

  if (error || !item) {
    return <ErrorState message={getErrorMessage(error ?? new Error("Item not found"))} onRetry={() => refetch()} />;
  }

  const detailRows = [
    { label: "SKU", value: item.sku },
    { label: "Category", value: item.category?.name ?? "—" },
    { label: "Subcategory", value: item.subcategory ?? "—" },
    { label: "Brand", value: item.brand ?? "—" },
    { label: "Model", value: item.model ?? "—" },
    { label: "Serial number", value: item.serialNumber ?? "—" },
    { label: "Department", value: item.department?.name ?? "—" },
    { label: "Supplier", value: item.supplier?.name ?? "—" },
    { label: "Location", value: item.location?.name ?? "—" },
    { label: "Purchase date", value: formatDate(item.purchaseDate) },
    { label: "Warranty expiry", value: formatDate(item.warrantyExpiry) },
    { label: "Created", value: formatDateTime(item.createdAt) },
    { label: "Last updated", value: formatDateTime(item.updatedAt) },
    { label: "Min / Max stock", value: `${formatNumber(item.minStockLevel)} / ${formatNumber(item.maxStockLevel)}` },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => router.push("/inventory")}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-semibold tracking-tight">{item.name}</h1>
              <InventoryStatusBadge status={item.status} />
            </div>
            <p className="text-sm text-muted-foreground">{item.sku}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setStatusDialog(true)}>
            <SlidersHorizontal className="h-4 w-4" /> Set status
          </Button>
          <Button variant="outline" onClick={() => setMovement({ item, mode: "out" })}>
            <ArrowUpFromLine className="h-4 w-4" /> Stock out
          </Button>
          <Button variant="outline" onClick={() => setMovement({ item, mode: "in" })}>
            <ArrowDownToLine className="h-4 w-4" /> Stock in
          </Button>
          <Button onClick={() => setEditing(true)}>
            <Pencil className="h-4 w-4" /> Edit
          </Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="p-6">
            <p className="text-sm text-muted-foreground">Current stock</p>
            <p className="mt-1 text-3xl font-bold tracking-tight">
              {formatNumber(item.quantity)} <span className="text-base font-normal text-muted-foreground">{item.unit}</span>
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <p className="text-sm text-muted-foreground">Unit cost</p>
            <p className="mt-1 text-3xl font-bold tracking-tight">{formatCurrency(item.unitCost)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <p className="text-sm text-muted-foreground">Total value</p>
            <p className="mt-1 text-3xl font-bold tracking-tight">{formatCurrency(item.totalValue)}</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Details</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="space-y-2.5">
              {detailRows.map((row) => (
                <div key={row.label} className="flex justify-between gap-4 text-sm">
                  <dt className="text-muted-foreground">{row.label}</dt>
                  <dd className="text-right font-medium">{row.value}</dd>
                </div>
              ))}
            </dl>
            {item.description ? (
              <p className="mt-4 rounded-lg bg-muted/50 p-3 text-sm text-muted-foreground">{item.description}</p>
            ) : null}
          </CardContent>
        </Card>

        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle className="text-base">Transaction history</CardTitle>
          </CardHeader>
          <CardContent>
            {txns?.data.length ? (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Type</TableHead>
                    <TableHead className="text-right">Qty</TableHead>
                    <TableHead className="text-right">Before → After</TableHead>
                    <TableHead>User</TableHead>
                    <TableHead>Date</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {txns.data.map((t) => (
                    <TableRow key={t.id}>
                      <TableCell><TransactionTypeBadge type={t.type} /></TableCell>
                      <TableCell className="text-right font-medium">{formatNumber(t.quantity)}</TableCell>
                      <TableCell className="text-right text-muted-foreground">
                        {formatNumber(t.previousQuantity)} → <span className="font-medium text-foreground">{formatNumber(t.newQuantity)}</span>
                      </TableCell>
                      <TableCell>
                        {t.user ? `${t.user.firstName} ${t.user.lastName}` : "—"}
                      </TableCell>
                      <TableCell className="text-muted-foreground">{formatDateTime(t.createdAt)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <p className="py-8 text-center text-sm text-muted-foreground">No transactions yet</p>
            )}
          </CardContent>
        </Card>
      </div>

      <ItemFormDialog open={editing} onOpenChange={setEditing} item={item} />
      <MovementDialog
        open={Boolean(movement)}
        onOpenChange={(o) => !o && setMovement(null)}
        item={movement?.item ?? null}
        mode={movement?.mode ?? "in"}
      />

      <Dialog open={statusDialog} onOpenChange={setStatusDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Set inventory status</DialogTitle>
            <DialogDescription>Manually override the status of this item</DialogDescription>
          </DialogHeader>
          <Select value={status || item.status} onValueChange={setStatus}>
            <SelectTrigger><SelectValue placeholder="Select status" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="IN_STOCK">In Stock</SelectItem>
              <SelectItem value="LOW_STOCK">Low Stock</SelectItem>
              <SelectItem value="OUT_OF_STOCK">Out of Stock</SelectItem>
              <SelectItem value="DAMAGED">Damaged</SelectItem>
              <SelectItem value="UNDER_MAINTENANCE">Under Maintenance</SelectItem>
              <SelectItem value="DISCONTINUED">Discontinued</SelectItem>
            </SelectContent>
          </Select>
          <DialogFooter>
            <Button variant="outline" onClick={() => setStatusDialog(false)}>Cancel</Button>
            <Button onClick={changeStatus}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}