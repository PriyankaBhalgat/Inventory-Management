"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Plus, Pencil } from "lucide-react";
import { assetApi, inventoryApi, userApi, locationApi, supplierApi, departmentApi } from "@/services/api";
import { useAuthStore } from "@/lib/auth";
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
import { AssetStatusBadge } from "@/components/status-badges";
import { formatCurrency, formatDate, getErrorMessage } from "@/lib/utils";
import type { Asset, AssetCondition, AssetStatus } from "@/types";

function AssetFormDialog({
  open,
  onOpenChange,
  asset,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  asset: Asset | null;
}) {
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const isAdmin = user?.role === "SUPER_ADMIN";
  const isEdit = Boolean(asset);

  const [form, setForm] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const { data: items } = useQuery({ queryKey: ["inventory", "asset-items"], queryFn: () => inventoryApi.list({ pageSize: 500 }) });
  const { data: users } = useQuery({ queryKey: ["users", "assignees"], queryFn: () => userApi.list({ pageSize: 500 }) });
  const { data: locations } = useQuery({ queryKey: ["locations"], queryFn: () => locationApi.list({ pageSize: 100 }) });
  const { data: suppliers } = useQuery({ queryKey: ["suppliers"], queryFn: () => supplierApi.list({ pageSize: 100 }) });
  const { data: departments } = useQuery({ queryKey: ["departments", "all"], queryFn: () => departmentApi.all(), enabled: isAdmin });

  const set = (key: string, value: string) => setForm((prev) => ({ ...prev, [key]: value }));

  const submit = async () => {
    if (!form.assetTag || !form.itemId) {
      toast.error("Asset tag and item are required");
      return;
    }
    setSubmitting(true);
    try {
      const payload = {
        assetTag: form.assetTag,
        serialNumber: form.serialNumber || null,
        itemId: form.itemId,
        departmentId: isAdmin ? form.departmentId || null : undefined,
        assignedToId: form.assignedToId || null,
        locationId: form.locationId || null,
        supplierId: form.supplierId || null,
        purchaseDate: form.purchaseDate || null,
        purchasePrice: Number(form.purchasePrice ?? 0),
        warrantyExpiry: form.warrantyExpiry || null,
        condition: (form.condition ?? "GOOD") as AssetCondition,
        notes: form.notes || null,
      };
      if (asset) await assetApi.update(asset.id, payload);
      else await assetApi.create(payload);
      toast.success(asset ? "Asset updated" : "Asset created");
      queryClient.invalidateQueries({ queryKey: ["assets"] });
      onOpenChange(false);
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
          <DialogTitle>{isEdit ? "Edit asset" : "Register asset"}</DialogTitle>
          <DialogDescription>Track an individual item as an asset</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label>Asset tag *</Label>
            <Input placeholder="AST-IT-001" value={form.assetTag ?? asset?.assetTag ?? ""} onChange={(e) => set("assetTag", e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label>Serial number</Label>
            <Input placeholder="SN-123456" value={form.serialNumber ?? asset?.serialNumber ?? ""} onChange={(e) => set("serialNumber", e.target.value)} />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label>Item *</Label>
            <Select value={form.itemId ?? asset?.itemId ?? ""} onValueChange={(v) => set("itemId", v)}>
              <SelectTrigger><SelectValue placeholder="Select inventory item" /></SelectTrigger>
              <SelectContent>
                {(items?.data ?? []).map((i) => (
                  <SelectItem key={i.id} value={i.id}>{i.name} ({i.sku})</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Assigned to</Label>
            <Select value={form.assignedToId ?? asset?.assignedToId ?? ""} onValueChange={(v) => set("assignedToId", v)}>
              <SelectTrigger><SelectValue placeholder="Unassigned" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="__none__">Unassigned</SelectItem>
                {(users?.data ?? []).map((u) => (
                  <SelectItem key={u.id} value={u.id}>{u.fullName}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Condition</Label>
            <Select value={form.condition ?? asset?.condition ?? "GOOD"} onValueChange={(v) => set("condition", v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="NEW">New</SelectItem>
                <SelectItem value="EXCELLENT">Excellent</SelectItem>
                <SelectItem value="GOOD">Good</SelectItem>
                <SelectItem value="FAIR">Fair</SelectItem>
                <SelectItem value="POOR">Poor</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Location</Label>
            <Select value={form.locationId ?? asset?.locationId ?? ""} onValueChange={(v) => set("locationId", v)}>
              <SelectTrigger><SelectValue placeholder="Select location" /></SelectTrigger>
              <SelectContent>
                {(locations?.data ?? []).map((l) => (
                  <SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Supplier</Label>
            <Select value={form.supplierId ?? asset?.supplierId ?? ""} onValueChange={(v) => set("supplierId", v)}>
              <SelectTrigger><SelectValue placeholder="Select supplier" /></SelectTrigger>
              <SelectContent>
                {(suppliers?.data ?? []).map((s) => (
                  <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {isAdmin ? (
            <div className="space-y-2 sm:col-span-2">
              <Label>Department</Label>
              <Select value={form.departmentId ?? asset?.departmentId ?? ""} onValueChange={(v) => set("departmentId", v)}>
                <SelectTrigger><SelectValue placeholder="Select department" /></SelectTrigger>
                <SelectContent>
                  {(departments?.data ?? []).map((d) => (
                    <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : null}
          <div className="space-y-2">
            <Label>Purchase date</Label>
            <Input type="date" value={form.purchaseDate ?? (asset?.purchaseDate ? asset.purchaseDate.slice(0, 10) : "")} onChange={(e) => set("purchaseDate", e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label>Purchase price ($)</Label>
            <Input type="number" min={0} step="0.01" value={form.purchasePrice ?? asset?.purchasePrice ?? 0} onChange={(e) => set("purchasePrice", e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label>Warranty expiry</Label>
            <Input type="date" value={form.warrantyExpiry ?? (asset?.warrantyExpiry ? asset.warrantyExpiry.slice(0, 10) : "")} onChange={(e) => set("warrantyExpiry", e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label>Status</Label>
            <Select value={form.status ?? asset?.status ?? "AVAILABLE"} onValueChange={(v) => set("status", v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="AVAILABLE">Available</SelectItem>
                <SelectItem value="ASSIGNED">Assigned</SelectItem>
                <SelectItem value="UNDER_MAINTENANCE">Under Maintenance</SelectItem>
                <SelectItem value="DAMAGED">Damaged</SelectItem>
                <SelectItem value="LOST">Lost</SelectItem>
                <SelectItem value="RETIRED">Retired</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label>Notes</Label>
            <Textarea rows={2} placeholder="Optional notes" value={form.notes ?? asset?.notes ?? ""} onChange={(e) => set("notes", e.target.value)} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={submit} disabled={submitting}>
            {submitting ? "Saving..." : isEdit ? "Save changes" : "Create asset"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function AssetsPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const isAdmin = user?.role === "SUPER_ADMIN";

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Asset | null>(null);

  const page = Math.max(1, Number(searchParams.get("page") ?? 1));
  const pageSize = Math.max(1, Number(searchParams.get("pageSize") ?? 10));
  const search = searchParams.get("search") ?? "";
  const status = searchParams.get("status") ?? "";

  const params: Record<string, unknown> = { page, pageSize, search, status };

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["assets", params],
    queryFn: () => assetApi.list(params),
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

  const setStatus = async (id: string, status: AssetStatus) => {
    try {
      await assetApi.setStatus(id, status);
      toast.success("Asset status updated");
      queryClient.invalidateQueries({ queryKey: ["assets"] });
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Assets</h1>
          <p className="mt-1 text-sm text-muted-foreground">Individually tracked equipment and devices</p>
        </div>
        <Button onClick={() => { setEditing(null); setFormOpen(true); }}>
          <Plus className="h-4 w-4" /> Register asset
        </Button>
      </div>

      <Card>
        <CardContent className="space-y-4 p-4">
          <DataTableToolbar
            search={search}
            searchPlaceholder="Search by tag, serial, item..."
            filters={
              <Select value={status} onValueChange={(v) => updateParams({ status: v })}>
                <SelectTrigger className="w-[160px]">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All statuses</SelectItem>
                  <SelectItem value="AVAILABLE">Available</SelectItem>
                  <SelectItem value="ASSIGNED">Assigned</SelectItem>
                  <SelectItem value="UNDER_MAINTENANCE">Under Maintenance</SelectItem>
                  <SelectItem value="DAMAGED">Damaged</SelectItem>
                  <SelectItem value="LOST">Lost</SelectItem>
                  <SelectItem value="RETIRED">Retired</SelectItem>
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
              title="No assets registered"
              description="Register equipment that needs individual tracking"
              action={{ label: "Register asset", onClick: () => { setEditing(null); setFormOpen(true); } }}
            />
          ) : (
            <>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Asset</TableHead>
                      <TableHead>Item</TableHead>
                      <TableHead>Assigned to</TableHead>
                      <TableHead>Location</TableHead>
                      <TableHead className="text-right">Price</TableHead>
                      <TableHead>Condition</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data!.data.map((a) => (
                      <TableRow key={a.id}>
                        <TableCell>
                          <p className="font-medium">{a.assetTag}</p>
                          <p className="text-xs text-muted-foreground">{a.serialNumber ?? "—"}</p>
                        </TableCell>
                        <TableCell>
                          <p className="text-sm">{a.item?.name ?? "—"}</p>
                          <p className="text-xs text-muted-foreground">{a.department?.code ?? ""}</p>
                        </TableCell>
                        <TableCell>
                          {a.assignedTo ? `${a.assignedTo.firstName} ${a.assignedTo.lastName}` : "—"}
                        </TableCell>
                        <TableCell className="text-sm">{a.location?.name ?? "—"}</TableCell>
                        <TableCell className="text-right">{formatCurrency(a.purchasePrice)}</TableCell>
                        <TableCell>
                          <span className="text-sm capitalize">{a.condition.toLowerCase()}</span>
                        </TableCell>
                        <TableCell><AssetStatusBadge status={a.status} /></TableCell>
                        <TableCell>
                          <div className="flex items-center justify-end gap-2">
                            <Select value={a.status} onValueChange={(v) => setStatus(a.id, v as AssetStatus)}>
                              <SelectTrigger className="h-8 w-[130px]">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="AVAILABLE">Available</SelectItem>
                                <SelectItem value="ASSIGNED">Assigned</SelectItem>
                                <SelectItem value="UNDER_MAINTENANCE">Maintenance</SelectItem>
                                <SelectItem value="DAMAGED">Damaged</SelectItem>
                                <SelectItem value="LOST">Lost</SelectItem>
                                <SelectItem value="RETIRED">Retired</SelectItem>
                              </SelectContent>
                            </Select>
                            <Button variant="ghost" size="icon" onClick={() => { setEditing(a); setFormOpen(true); }}>
                              <Pencil className="h-4 w-4" />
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

      <AssetFormDialog open={formOpen} onOpenChange={setFormOpen} asset={editing} />
    </div>
  );
}