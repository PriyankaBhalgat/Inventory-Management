"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Plus, Pencil, Power, Users, Boxes } from "lucide-react";
import { departmentApi, userApi } from "@/services/api";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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
import { DataTableToolbar } from "@/components/data-table-toolbar";
import { Pagination } from "@/components/pagination";
import { EmptyState } from "@/components/empty-state";
import { ErrorState } from "@/components/error-state";
import { ActiveBadge } from "@/components/status-badges";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { formatNumber, getErrorMessage } from "@/lib/utils";
import type { Department } from "@/types";

export default function DepartmentsPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Department | null>(null);
  const [form, setForm] = useState<Record<string, string>>({});
  const [toggling, setToggling] = useState<Department | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const page = Math.max(1, Number(searchParams.get("page") ?? 1));
  const pageSize = Math.max(1, Number(searchParams.get("pageSize") ?? 10));
  const search = searchParams.get("search") ?? "";
  const status = searchParams.get("status") ?? "";

  const params: Record<string, unknown> = { page, pageSize, search, status };

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["departments", params],
    queryFn: () => departmentApi.list(params),
  });

  const { data: candidates } = useQuery({
    queryKey: ["manager-candidates"],
    queryFn: () => userApi.managerCandidates({}),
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

  const openEdit = (d: Department) => {
    setEditing(d);
    setForm({ code: d.code, name: d.name, description: d.description ?? "", managerId: d.managerId ?? "" });
    setFormOpen(true);
  };

  const submit = async () => {
    if (!form.code || !form.name) {
      toast.error("Code and name are required");
      return;
    }
    setSubmitting(true);
    try {
      const payload = {
        code: form.code,
        name: form.name,
        description: form.description || null,
        managerId: form.managerId || null,
      };
      if (editing) await departmentApi.update(editing.id, payload);
      else await departmentApi.create(payload);
      toast.success(editing ? "Department updated" : "Department created");
      queryClient.invalidateQueries({ queryKey: ["departments"] });
      setFormOpen(false);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const toggleStatus = async (d: Department) => {
    try {
      await departmentApi.setStatus(d.id, d.status !== "ACTIVE");
      toast.success(d.status === "ACTIVE" ? "Department deactivated" : "Department activated");
      queryClient.invalidateQueries({ queryKey: ["departments"] });
      queryClient.invalidateQueries({ queryKey: ["departments", "all"] });
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Departments</h1>
          <p className="mt-1 text-sm text-muted-foreground">Manage organizational departments and their managers</p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" /> Add department
        </Button>
      </div>

      <Card>
        <CardContent className="space-y-4 p-4">
          <DataTableToolbar
            search={search}
            searchPlaceholder="Search by name or code..."
            filters={
              <Select value={status} onValueChange={(v) => updateParams({ status: v })}>
                <SelectTrigger className="w-[140px]">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All</SelectItem>
                  <SelectItem value="ACTIVE">Active</SelectItem>
                  <SelectItem value="INACTIVE">Inactive</SelectItem>
                </SelectContent>
              </Select>
            }
          />

          {isLoading ? (
            <div className="space-y-2">
              {[...Array(6)].map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}
            </div>
          ) : error ? (
            <ErrorState message={getErrorMessage(error)} onRetry={() => refetch()} />
          ) : data?.data.length === 0 ? (
            <EmptyState title="No departments" description="Create your first department" action={{ label: "Add department", onClick: openCreate }} />
          ) : (
            <>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Code</TableHead>
                      <TableHead>Department</TableHead>
                      <TableHead>Manager</TableHead>
                      <TableHead className="text-right">Users</TableHead>
                      <TableHead className="text-right">Inventory</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data!.data.map((d) => (
                      <TableRow key={d.id}>
                        <TableCell>
                          <Badge variant="secondary">{d.code}</Badge>
                        </TableCell>
                        <TableCell>
                          <p className="font-medium">{d.name}</p>
                          {d.description ? (
                            <p className="max-w-xs truncate text-xs text-muted-foreground">{d.description}</p>
                          ) : null}
                        </TableCell>
                        <TableCell className="text-sm">
                          {d.manager ? `${d.manager.firstName} ${d.manager.lastName}` : "—"}
                        </TableCell>
                        <TableCell className="text-right">
                          <span className="inline-flex items-center gap-1 font-medium">
                            <Users className="h-3.5 w-3.5 text-muted-foreground" />
                            {formatNumber(d.userCount ?? 0)}
                          </span>
                        </TableCell>
                        <TableCell className="text-right">
                          <span className="inline-flex items-center gap-1 font-medium">
                            <Boxes className="h-3.5 w-3.5 text-muted-foreground" />
                            {formatNumber(d.inventoryCount ?? 0)}
                          </span>
                        </TableCell>
                        <TableCell><ActiveBadge active={d.status === "ACTIVE"} /></TableCell>
                        <TableCell>
                          <div className="flex items-center justify-end gap-1">
                            <Button variant="ghost" size="icon" onClick={() => openEdit(d)}>
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button variant="ghost" size="icon" onClick={() => setToggling(d)}>
                              <Power className="h-4 w-4" />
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

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit department" : "Add department"}</DialogTitle>
            <DialogDescription>Departments isolate all inventory data</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Code *</Label>
                <Input
                  value={form.code ?? ""}
                  onChange={(e) => set("code", e.target.value.toUpperCase())}
                  placeholder="IT"
                  maxLength={10}
                />
              </div>
              <div className="space-y-2">
                <Label>Name *</Label>
                <Input value={form.name ?? ""} onChange={(e) => set("name", e.target.value)} placeholder="IT Department" />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Manager</Label>
              <Select value={form.managerId ?? ""} onValueChange={(v) => set("managerId", v)}>
                <SelectTrigger><SelectValue placeholder="Select manager" /></SelectTrigger>
                <SelectContent>
                  {(candidates?.data ?? []).map((u) => (
                    <SelectItem key={u.id} value={u.id}>{u.firstName} {u.lastName}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Description</Label>
              <Textarea rows={3} value={form.description ?? ""} onChange={(e) => set("description", e.target.value)} />
            </div>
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
            ? "Deactivating a department also deactivates its users. They will not be able to log in."
            : "The department and its users will be reactivated."
        }
        confirmLabel={toggling?.status === "ACTIVE" ? "Deactivate" : "Activate"}
        destructive={toggling?.status === "ACTIVE"}
        onConfirm={() => { if (toggling) toggleStatus(toggling); }}
      />
    </div>
  );
}