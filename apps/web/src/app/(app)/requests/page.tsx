"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Check, Plus, X } from "lucide-react";
import { requestApi, inventoryApi } from "@/services/api";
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
import { RequestStatusBadge, PriorityBadge } from "@/components/status-badges";
import { formatDateTime, getErrorMessage } from "@/lib/utils";
import type { RequestType, RequestPriority, InventoryItem } from "@/types";

function RequestFormDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const [type, setType] = useState<RequestType>("ADDITIONAL_STOCK");
  const [priority, setPriority] = useState<RequestPriority>("MEDIUM");
  const [reason, setReason] = useState("");
  const [rows, setRows] = useState<{ itemId: string; itemName: string; quantity: number }[]>([
    { itemId: "", itemName: "", quantity: 1 },
  ]);
  const [submitting, setSubmitting] = useState(false);

  const { data: items } = useQuery({
    queryKey: ["inventory", "all-for-request"],
    queryFn: () => inventoryApi.list({ pageSize: 500 }),
  });

  const selectItem = (index: number, item: InventoryItem) => {
    setRows((prev) => prev.map((r, i) => (i === index ? { ...r, itemId: item.id, itemName: item.name } : r)));
  };

  const submit = async () => {
    if (!rows.length || rows.some((r) => !r.itemName || r.quantity <= 0)) {
      toast.error("Please fill in all request items");
      return;
    }
    setSubmitting(true);
    try {
      await requestApi.create({
        type,
        priority,
        reason,
        items: rows.map((r) => ({
          itemId: r.itemId || null,
          itemName: r.itemName,
          quantity: r.quantity,
        })),
      });
      toast.success("Request created");
      queryClient.invalidateQueries({ queryKey: ["requests"] });
      onOpenChange(false);
      setRows([{ itemId: "", itemName: "", quantity: 1 }]);
      setReason("");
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
          <DialogTitle>Create stock request</DialogTitle>
          <DialogDescription>Request new inventory or additional stock</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>Request type</Label>
              <Select value={type} onValueChange={(v) => setType(v as RequestType)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="NEW_INVENTORY">New inventory</SelectItem>
                  <SelectItem value="ADDITIONAL_STOCK">Additional stock</SelectItem>
                  <SelectItem value="REPLACEMENT">Replacement</SelectItem>
                  <SelectItem value="TRANSFER">Transfer</SelectItem>
                  <SelectItem value="CONSUMABLES">Consumables</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Priority</Label>
              <Select value={priority} onValueChange={(v) => setPriority(v as RequestPriority)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="LOW">Low</SelectItem>
                  <SelectItem value="MEDIUM">Medium</SelectItem>
                  <SelectItem value="HIGH">High</SelectItem>
                  <SelectItem value="URGENT">Urgent</SelectItem>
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
                  <Select value={row.itemId} onValueChange={(v) => {
                    const item = items?.data.find((i) => i.id === v);
                    if (item) selectItem(index, item);
                  }}>
                    <SelectTrigger><SelectValue placeholder="Select item" /></SelectTrigger>
                    <SelectContent>
                      {(items?.data ?? []).map((i) => (
                        <SelectItem key={i.id} value={i.id}>{i.name} ({i.sku})</SelectItem>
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
                      setRows((prev) =>
                        prev.map((r, i) => (i === index ? { ...r, quantity: Number(e.target.value) } : r))
                      )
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
            <Button variant="outline" size="sm" onClick={() => setRows((prev) => [...prev, { itemId: "", itemName: "", quantity: 1 }])}>
              <Plus className="h-3.5 w-3.5" /> Add item
            </Button>
          </div>

          <div className="space-y-2">
            <Label>Reason</Label>
            <Textarea placeholder="Why do you need this stock?" value={reason} onChange={(e) => setReason(e.target.value)} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={submit} disabled={submitting}>
            {submitting ? "Creating..." : "Create request"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function RequestsPage() {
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
    queryKey: ["requests", params],
    queryFn: () => requestApi.list(params),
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

  const act = async (id: string, action: "approve" | "reject" | "submit" | "cancel" | "fulfill") => {
    try {
      if (action === "approve") await requestApi.approve(id);
      else if (action === "reject") {
        const reason = window.prompt("Rejection reason:");
        if (!reason) return;
        await requestApi.reject(id, reason);
      } else if (action === "submit") await requestApi.submit(id);
      else if (action === "cancel") await requestApi.cancel(id);
      else await requestApi.fulfill(id);
      toast.success("Request updated");
      queryClient.invalidateQueries({ queryKey: ["requests"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Stock Requests</h1>
          <p className="mt-1 text-sm text-muted-foreground">Request and approve stock for your department</p>
        </div>
        <Button onClick={() => setFormOpen(true)}>
          <Plus className="h-4 w-4" /> New request
        </Button>
      </div>

      <Card>
        <CardContent className="space-y-4 p-4">
          <DataTableToolbar
            searchPlaceholder="Search requests..."
            filters={
              <Select value={status} onValueChange={(v) => updateParams({ status: v })}>
                <SelectTrigger className="w-[150px]">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All statuses</SelectItem>
                  <SelectItem value="DRAFT">Draft</SelectItem>
                  <SelectItem value="PENDING">Pending</SelectItem>
                  <SelectItem value="APPROVED">Approved</SelectItem>
                  <SelectItem value="REJECTED">Rejected</SelectItem>
                  <SelectItem value="FULFILLED">Fulfilled</SelectItem>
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
              title="No requests yet"
              description="Create a stock request to get started"
              action={{ label: "New request", onClick: () => setFormOpen(true) }}
            />
          ) : (
            <>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Request</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Requester</TableHead>
                      <TableHead>Priority</TableHead>
                      <TableHead>Items</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data!.data.map((r) => (
                      <TableRow key={r.id} className="cursor-pointer" onClick={() => router.push(`/requests/${r.id}`)}>
                        <TableCell>
                          <p className="font-medium">{r.requestNumber}</p>
                          <p className="text-xs text-muted-foreground">{r.department?.name}</p>
                        </TableCell>
                        <TableCell>
                          <span className="text-sm capitalize">{r.type.toLowerCase().replace(/_/g, " ")}</span>
                        </TableCell>
                        <TableCell>
                          {r.requester ? `${r.requester.firstName} ${r.requester.lastName}` : "—"}
                        </TableCell>
                        <TableCell><PriorityBadge priority={r.priority} /></TableCell>
                        <TableCell className="text-sm">
                          {r.items?.reduce((sum, i) => sum + i.quantity, 0) ?? 0} units
                        </TableCell>
                        <TableCell><RequestStatusBadge status={r.status} /></TableCell>
                        <TableCell className="text-muted-foreground">{formatDateTime(r.createdAt)}</TableCell>
                        <TableCell>
                          <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
                            {r.status === "DRAFT" ? (
                              <>
                                <Button variant="outline" size="sm" onClick={() => act(r.id, "submit")}>Submit</Button>
                                <Button variant="ghost" size="sm" onClick={() => act(r.id, "cancel")}>Cancel</Button>
                              </>
                            ) : null}
                            {r.status === "PENDING" && canApprove ? (
                              <>
                                <Button variant="outline" size="sm" className="text-success" onClick={() => act(r.id, "approve")}>
                                  <Check className="h-3.5 w-3.5" /> Approve
                                </Button>
                                <Button variant="ghost" size="sm" className="text-destructive" onClick={() => act(r.id, "reject")}>
                                  <X className="h-3.5 w-3.5" /> Reject
                                </Button>
                              </>
                            ) : null}
                            {r.status === "APPROVED" && canApprove ? (
                              <Button variant="outline" size="sm" onClick={() => act(r.id, "fulfill")}>
                                Fulfill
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

      <RequestFormDialog open={formOpen} onOpenChange={setFormOpen} />
    </div>
  );
}