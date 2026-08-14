"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Plus, Pencil, Power } from "lucide-react";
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
import { ActiveBadge } from "@/components/status-badges";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { formatDate, getErrorMessage } from "@/lib/utils";
import type { Category, Location, Supplier } from "@/types";

export type ReferenceKind = "categories" | "locations" | "suppliers";

interface CrudApi {
  list: (params: Record<string, unknown>) => Promise<any>;
  create: (body: unknown) => Promise<any>;
  update: (id: string, body: unknown) => Promise<any>;
  setStatus: (id: string, active: boolean) => Promise<any>;
}

const columnsByKind: Record<ReferenceKind, { label: string; render: (row: any) => React.ReactNode }[]> = {
  categories: [
    { label: "Description", render: (r: Category) => <span className="text-sm">{r.description ?? "—"}</span> },
  ],
  locations: [
    { label: "Description", render: (r: Location) => <span className="text-sm">{r.description ?? "—"}</span> },
  ],
  suppliers: [
    { label: "Contact person", render: (r: Supplier) => <span className="text-sm">{r.contactPerson ?? "—"}</span> },
    { label: "Email", render: (r: Supplier) => <span className="text-sm">{r.email ?? "—"}</span> },
    { label: "Phone", render: (r: Supplier) => <span className="text-sm">{r.phone ?? "—"}</span> },
    { label: "Tax number", render: (r: Supplier) => <span className="text-sm">{r.taxNumber ?? "—"}</span> },
  ],
};

export function ReferencePage({ kind, api, title, description, extraFields }: {
  kind: ReferenceKind;
  api: CrudApi;
  title: string;
  description: string;
  extraFields?: React.ReactNode;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const isAdmin = user?.role === "SUPER_ADMIN";

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<any | null>(null);
  const [form, setForm] = useState<Record<string, string>>({});
  const [toggling, setToggling] = useState<any | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const page = Math.max(1, Number(searchParams.get("page") ?? 1));
  const pageSize = Math.max(1, Number(searchParams.get("pageSize") ?? 10));
  const search = searchParams.get("search") ?? "";

  const params: Record<string, unknown> = { page, pageSize, search };

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: [kind, params],
    queryFn: () => api.list(params),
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

  const set = (key: string, value: string) => setForm((prev) => ({ ...prev, [key]: value }));

  const openCreate = () => {
    setEditing(null);
    setForm({});
    setFormOpen(true);
  };

  const openEdit = (row: any) => {
    setEditing(row);
    setForm({ ...row });
    setFormOpen(true);
  };

  const submit = async () => {
    if (!form.name) {
      toast.error("Name is required");
      return;
    }
    setSubmitting(true);
    try {
      const payload = {
        name: form.name,
        description: form.description || null,
        contactPerson: form.contactPerson || null,
        email: form.email || null,
        phone: form.phone || null,
        address: form.address || null,
        taxNumber: form.taxNumber || null,
        notes: form.notes || null,
      };
      if (editing) await api.update(editing.id, payload);
      else await api.create(payload);
      toast.success(editing ? "Updated" : "Created");
      queryClient.invalidateQueries({ queryKey: [kind] });
      setFormOpen(false);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const toggleStatus = async (row: any) => {
    try {
      await api.setStatus(row.id, row.status !== "ACTIVE");
      toast.success("Status updated");
      queryClient.invalidateQueries({ queryKey: [kind] });
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const columns = columnsByKind[kind];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{description}</p>
        </div>
        {isAdmin ? (
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" /> Add {kind === "categories" ? "category" : kind === "locations" ? "location" : "supplier"}
          </Button>
        ) : null}
      </div>

      <Card>
        <CardContent className="space-y-4 p-4">
          <DataTableToolbar search={search} searchPlaceholder={`Search ${title.toLowerCase()}...`} />

          {isLoading ? (
            <div className="space-y-2">
              {[...Array(6)].map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}
            </div>
          ) : error ? (
            <ErrorState message={getErrorMessage(error)} onRetry={() => refetch()} />
          ) : data?.data.length === 0 ? (
            <EmptyState
              title={`No ${kind} found`}
              description={`Add your first ${kind === "categories" ? "category" : kind === "locations" ? "location" : "supplier"} to get started`}
              action={isAdmin ? { label: "Add", onClick: openCreate } : undefined}
            />
          ) : (
            <>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      {columns.map((c) => (
                        <TableHead key={c.label}>{c.label}</TableHead>
                      ))}
                      <TableHead>Created</TableHead>
                      <TableHead>Status</TableHead>
                      {isAdmin ? <TableHead className="text-right">Actions</TableHead> : null}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data!.data.map((row: any) => (
                      <TableRow key={row.id}>
                        <TableCell>
                          <p className="font-medium">{row.name}</p>
                        </TableCell>
                        {columns.map((c) => (
                          <TableCell key={c.label}>{c.render(row)}</TableCell>
                        ))}
                        <TableCell className="text-muted-foreground">{formatDate(row.createdAt)}</TableCell>
                        <TableCell><ActiveBadge active={row.status === "ACTIVE"} /></TableCell>
                        {isAdmin ? (
                          <TableCell>
                            <div className="flex items-center justify-end gap-1">
                              <Button variant="ghost" size="icon" title="Edit" onClick={() => openEdit(row)}>
                                <Pencil className="h-4 w-4" />
                              </Button>
                              <Button variant="ghost" size="icon" title={row.status === "ACTIVE" ? "Deactivate" : "Activate"} onClick={() => setToggling(row)}>
                                <Power className="h-4 w-4" />
                              </Button>
                            </div>
                          </TableCell>
                        ) : null}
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

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editing
                ? `Edit ${kind === "categories" ? "category" : kind === "locations" ? "location" : "supplier"}`
                : `Add ${kind === "categories" ? "category" : kind === "locations" ? "location" : "supplier"}`}
            </DialogTitle>
            <DialogDescription>Fill in the details below</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
            <div className="space-y-2">
              <Label>Name *</Label>
              <Input value={form.name ?? ""} onChange={(e) => set("name", e.target.value)} placeholder="Name" />
            </div>
            {kind === "suppliers" ? (
              <>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label>Contact person</Label>
                    <Input value={form.contactPerson ?? ""} onChange={(e) => set("contactPerson", e.target.value)} />
                  </div>
                  <div className="space-y-2">
                    <Label>Email</Label>
                    <Input type="email" value={form.email ?? ""} onChange={(e) => set("email", e.target.value)} />
                  </div>
                  <div className="space-y-2">
                    <Label>Phone</Label>
                    <Input value={form.phone ?? ""} onChange={(e) => set("phone", e.target.value)} />
                  </div>
                  <div className="space-y-2">
                    <Label>Tax / VAT / GST number</Label>
                    <Input value={form.taxNumber ?? ""} onChange={(e) => set("taxNumber", e.target.value)} />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>Address</Label>
                  <Input value={form.address ?? ""} onChange={(e) => set("address", e.target.value)} />
                </div>
              </>
            ) : null}
            <div className="space-y-2">
              <Label>Description</Label>
              <Textarea rows={2} value={form.description ?? ""} onChange={(e) => set("description", e.target.value)} />
            </div>
            {kind === "suppliers" ? (
              <div className="space-y-2">
                <Label>Notes</Label>
                <Textarea rows={2} value={form.notes ?? ""} onChange={(e) => set("notes", e.target.value)} />
              </div>
            ) : null}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setFormOpen(false)}>Cancel</Button>
            <Button onClick={submit} disabled={submitting}>
              {submitting ? "Saving..." : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(toggling)}
        onOpenChange={(o) => !o && setToggling(null)}
        title={toggling?.status === "ACTIVE" ? `Deactivate ${toggling?.name}?` : `Activate ${toggling?.name}?`}
        description={
          toggling?.status === "ACTIVE"
            ? "Deactivated records cannot be used for new items."
            : "The record will become available again."
        }
        confirmLabel={toggling?.status === "ACTIVE" ? "Deactivate" : "Activate"}
        destructive={toggling?.status === "ACTIVE"}
        onConfirm={() => toggling && toggleStatus(toggling)}
      />
    </div>
  );
}