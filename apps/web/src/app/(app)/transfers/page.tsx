"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Check, PackageCheck, Plus, X } from "lucide-react";
import { transferApi, inventoryApi, departmentApi } from "@/services/api";
import { useAuthStore, canManageApprovals } from "@/lib/auth";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { DataTableToolbar } from "@/components/data-table-toolbar";
import { Pagination } from "@/components/pagination";
import { EmptyState } from "@/components/empty-state";
import { ErrorState } from "@/components/error-state";
import { TransferStatusBadge } from "@/components/status-badges";
import { formatDateTime, formatNumber, getErrorMessage } from "@/lib/utils";
import type { TransferItem as TransferItemType } from "@/types";

function TransferFormDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const isAdmin = user?.role === "SUPER_ADMIN";
  const [sourceDepartmentId, setSourceDepartmentId] = useState(user?.departmentId ?? "");
  const [destinationDepartmentId, setDestinationDepartmentId] = useState("");
  const [reason, setReason] = useState("");
  const [rows, setRows] = useState<TransferItemType["quantity"] extends never ? never : { itemId: string; quantity: number }[]>([{ itemId: "", quantity: 1 }]);
  const [submitting, setSubmitting] = useState(false);

  const { data: items } = useQuery({
    queryKey: ["inventory", "transfer-source", sourceDepartmentId],
    queryFn: () =>
      inventoryApi.list({
        pageSize: 500,
        departmentId: isAdmin ? sourceDepartmentId : undefined,
      }),
  });

  const { data: departments } = useQuery({
    queryKey: ["departments", "all"],
    queryFn: () => departmentApi.all(),
  });

  const submit = async () => {
    if (!destinationDepartmentId || rows.some((r) => !r.itemId || r.quantity <= 0)) {
      toast.error("Please select a destination department and valid items");
      return;
    }
    setSubmitting(true);
    try {
      await transferApi.create({
        sourceDepartmentId: isAdmin ? sourceDepartmentId : undefined,
        destinationDepartmentId,
        reason,
        items: rows.map((r) => ({ itemId: r.itemId, quantity: r.quantity })),
      });
      toast.success("Transfer request created");
      queryClient.invalidateQueries({ queryKey: ["transfers"] });
      onOpenChange(false);
      setRows([{ itemId: "", quantity: 1 }]);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Create transfer</DialogTitle>
          <DialogDescription>Move inventory from one department to another</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>Source department</Label>
              <Select value={sourceDepartmentId} onValueChange={setSourceDepartmentId} disabled={!isAdmin}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {(departments?.data ?? []).map((d) => (
                    <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Destination department *</Label>
              <Select value={destinationDepartmentId} onValueChange={setDestinationDepartmentId}>
                <SelectTrigger><SelectValue placeholder="Select department" /></SelectTrigger>
                <SelectContent>
                  {(departments?.data ?? [])
                    .filter((d) => d.id !== sourceDepartmentId)
                    .map((d) => (
                      <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-3">
            <Label>Items</Label>
            {rows.map((row, index) => (
              <div key={index} className="flex items-end gap-2">
                <div className="flex-1 space-y-2">
                  <Label className="text-xs">Item</Label>
                  <Select
                    value={row.itemId}
                    onValueChange={(v) => setRows((prev) => prev.map((r, i) => (i === index ? { ...r, itemId: v } : r)))}
                  >
                    <SelectTrigger><SelectValue placeholder="Select item" /></SelectTrigger>
                    <SelectContent>
                      {(items?.data ?? []).map((i) => (
                        <SelectItem key={i.id} value={i.id}>
                          {i.name} ({formatNumber(i.quantity)} {i.unit} available)
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="w-28 space-y-2">
                  <Label className="text-xs">Quantity</Label>
                  <Input
                    type="number"
                    min={1}
                    value={row.quantity}
                    onChange={(e) =>
                      setRows((prev) => prev.map((r, i) => (i === index ? { ...r, quantity: Number(e.target.value) } : r)))
                    }
                  />
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setRows((prev) => prev.filter((_, i) => i !== index))}
                  disabled={rows.length === 1}
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            ))}
            <Button variant="outline" size="sm" onClick={() => setRows((prev) => [...prev, { itemId: "", quantity: 1 }])}>
              <Plus className="h-3.5 w-3.5" /> Add item
            </Button>
          </div>

          <div className="space-y-2">
            <Label>Reason</Label>
            <Textarea placeholder="Why is this stock being transferred?" value={reason} onChange={(e) => setReason(e.target.value)} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={submit} disabled={submitting}>
            {submitting ? "Creating..." : "Create transfer"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function TransfersPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const canApprove = canManageApprovals(user);
  const [formOpen, setFormOpen] = useState(false);

  const page = Math.max(1, Number(searchParams.get("page") ?? 1));
  const pageSize = Math.max(1, Number(searchParams.get("pageSize") ?? 10));
  const status = searchParams.get("status") ?? "";

  const params: Record<string, unknown> = { page, pageSize, status };

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["transfers", params],
    queryFn: () => transferApi.list(params),
  });

  const updateParams = (patch: Record<string, unknown>) => {
    const next = new URLSearchParams(searchParams);
    Object.entries(patch).forEach(([key, value]) => {
      if (!value) next.delete(key);
      else next.set(key, String(value));
    });
    next.set("page", "1");
    router.push(`?${next.toString()}`);
  };

  const act = async (id: string, action: "approve" | "reject" | "receive") => {
    try {
      if (action === "approve") await transferApi.approve(id);
      else if (action === "reject") {
        const reason = window.prompt("Rejection reason:");
        if (!reason) return;
        await transferApi.reject(id, reason);
      } else await transferApi.receive(id);
      toast.success("Transfer updated");
      queryClient.invalidateQueries({ queryKey: ["transfers"] });
      queryClient.invalidateQueries({ queryKey: ["inventory"] });
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Transfers</h1>
          <p className="mt-1 text-sm text-muted-foreground">Move inventory between departments</p>
        </div>
        <Button onClick={() => setFormOpen(true)}>
          <Plus className="h-4 w-4" /> New transfer
        </Button>
      </div>

      <Card>
        <CardContent className="space-y-4 p-4">
          <DataTableToolbar
            searchPlaceholder="Search transfers..."
            filters={
              <Select value={status} onValueChange={(v) => updateParams({ status: v })}>
                <SelectTrigger className="w-[150px]">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All statuses</SelectItem>
                  <SelectItem value="PENDING">Pending</SelectItem>
                  <SelectItem value="APPROVED">Approved</SelectItem>
                  <SelectItem value="REJECTED">Rejected</SelectItem>
                  <SelectItem value="RECEIVED">Received</SelectItem>
                  <SelectItem value="CANCELLED">Cancelled</SelectItem>
                </SelectContent>
              </Select>
            }
          />

          {isLoading ? (
            <div className="space-y-2">
              {[...Array(8)].map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}
            </div>
          ) : error ? (
            <ErrorState message={getErrorMessage(error)} onRetry={() => refetch()} />
          ) : data?.data.length === 0 ? (
            <EmptyState
              title="No transfers yet"
              description="Transfer inventory between departments"
              action={{ label: "New transfer", onClick: () => setFormOpen(true) }}
            />
          ) : (
            <>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Transfer</TableHead>
                      <TableHead>Route</TableHead>
                      <TableHead>Items</TableHead>
                      <TableHead>Created by</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data!.data.map((t) => (
                      <TableRow key={t.id} className="cursor-pointer" onClick={() => router.push(`/transfers/${t.id}`)}>
                        <TableCell>
                          <p className="font-medium">{t.transferNumber}</p>
                        </TableCell>
                        <TableCell>
                          <span className="text-sm">
                            <span className="font-medium text-foreground">{t.sourceDepartment?.code}</span>
                            <span className="mx-1.5 text-muted-foreground">→</span>
                            <span className="font-medium text-foreground">{t.destinationDepartment?.code}</span>
                          </span>
                        </TableCell>
                        <TableCell className="text-sm">
                          {t.items?.reduce((sum, i) => sum + i.quantity, 0) ?? 0} units
                        </TableCell>
                        <TableCell>
                          {t.createdBy ? `${t.createdBy.firstName} ${t.createdBy.lastName}` : "—"}
                        </TableCell>
                        <TableCell><TransferStatusBadge status={t.status} /></TableCell>
                        <TableCell className="text-muted-foreground">{formatDateTime(t.createdAt)}</TableCell>
                        <TableCell>
                          <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
                            {t.status === "PENDING" && canApprove ? (
                              <>
                                <Button variant="outline" size="sm" className="text-success" onClick={() => act(t.id, "approve")}>
                                  <Check className="h-3.5 w-3.5" /> Approve
                                </Button>
                                <Button variant="ghost" size="sm" className="text-destructive" onClick={() => act(t.id, "reject")}>
                                  <X className="h-3.5 w-3.5" /> Reject
                                </Button>
                              </>
                            ) : null}
                            {t.status === "APPROVED" && canApprove ? (
                              <Button variant="outline" size="sm" onClick={() => act(t.id, "receive")}>
                                <PackageCheck className="h-3.5 w-3.5" /> Receive
                              </Button>
                            ) : null}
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

      <TransferFormDialog open={formOpen} onOpenChange={setFormOpen} />
    </div>
  );
}