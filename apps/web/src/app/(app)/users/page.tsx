"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { KeyRound, Pencil, Plus, Power } from "lucide-react";
import { userApi, departmentApi } from "@/services/api";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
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
import { ActiveBadge, RoleBadge } from "@/components/status-badges";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { formatDate, getErrorMessage, initials } from "@/lib/utils";
import type { User } from "@/types";

function UserFormDialog({ open, onOpenChange, user }: { open: boolean; onOpenChange: (o: boolean) => void; user: User | null }) {
  const queryClient = useQueryClient();
  const isEdit = Boolean(user);

  const [form, setForm] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const { data: departments } = useQuery({
    queryKey: ["departments", "all"],
    queryFn: () => departmentApi.all(),
  });

  const set = (key: string, value: string) => setForm((prev) => ({ ...prev, [key]: value }));

  const submit = async () => {
    if (!form.firstName || !form.lastName || !form.email || !form.username || (isEdit ? false : !form.password)) {
      toast.error("Please fill in all required fields");
      return;
    }
    setSubmitting(true);
    try {
      const payload = {
        firstName: form.firstName,
        lastName: form.lastName,
        email: form.email,
        username: form.username,
        password: form.password,
        phone: form.phone || null,
        employeeId: form.employeeId || null,
        role: form.role || "DEPARTMENT_USER",
        departmentId: form.departmentId || null,
      };
      if (isEdit) {
        const { password, ...rest } = payload;
        await userApi.update(user!.id, rest);
        toast.success("User updated");
      } else {
        await userApi.create(payload);
        toast.success("User created");
      }
      queryClient.invalidateQueries({ queryKey: ["users"] });
      onOpenChange(false);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const role = form.role ?? user?.role ?? "DEPARTMENT_USER";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit user" : "Create user"}</DialogTitle>
          <DialogDescription>
            {isEdit ? `Editing ${user?.fullName}` : "Create an account and assign a role and department"}
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label>First name *</Label>
            <Input value={form.firstName ?? user?.firstName ?? ""} onChange={(e) => set("firstName", e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label>Last name *</Label>
            <Input value={form.lastName ?? user?.lastName ?? ""} onChange={(e) => set("lastName", e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label>Email *</Label>
            <Input type="email" value={form.email ?? user?.email ?? ""} onChange={(e) => set("email", e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label>Username *</Label>
            <Input value={form.username ?? user?.username ?? ""} onChange={(e) => set("username", e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label>Phone</Label>
            <Input value={form.phone ?? user?.phone ?? ""} onChange={(e) => set("phone", e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label>Employee ID</Label>
            <Input value={form.employeeId ?? user?.employeeId ?? ""} onChange={(e) => set("employeeId", e.target.value)} />
          </div>
          {!isEdit ? (
            <div className="space-y-2">
              <Label>Password *</Label>
              <Input type="password" placeholder="Min 8 chars, upper+lower+number" value={form.password ?? ""} onChange={(e) => set("password", e.target.value)} />
            </div>
          ) : null}
          <div className="space-y-2">
            <Label>Role</Label>
            <Select value={role} onValueChange={(v) => set("role", v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="SUPER_ADMIN">Super Admin</SelectItem>
                <SelectItem value="DEPARTMENT_MANAGER">Department Manager</SelectItem>
                <SelectItem value="DEPARTMENT_USER">Department User</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Department</Label>
            <Select value={form.departmentId ?? user?.departmentId ?? ""} onValueChange={(v) => set("departmentId", v)} disabled={role === "SUPER_ADMIN"}>
              <SelectTrigger><SelectValue placeholder={role === "SUPER_ADMIN" ? "N/A for Super Admins" : "Select department"} /></SelectTrigger>
              <SelectContent>
                {(departments?.data ?? []).map((d) => (
                  <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={submit} disabled={submitting}>
            {submitting ? "Saving..." : isEdit ? "Save changes" : "Create user"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function UsersPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<User | null>(null);
  const [toggling, setToggling] = useState<User | null>(null);
  const [resetting, setResetting] = useState<User | null>(null);
  const [newPassword, setNewPassword] = useState("");

  const page = Math.max(1, Number(searchParams.get("page") ?? 1));
  const pageSize = Math.max(1, Number(searchParams.get("pageSize") ?? 10));
  const search = searchParams.get("search") ?? "";
  const role = searchParams.get("role") ?? "";
  const departmentId = searchParams.get("departmentId") ?? "";

  const params: Record<string, unknown> = { page, pageSize, search, role, departmentId };

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["users", params],
    queryFn: () => userApi.list(params),
  });

  const { data: departments } = useQuery({ queryKey: ["departments", "all"], queryFn: () => departmentApi.all() });

  const updateParams = (patch: Record<string, unknown>) => {
    const next = new URLSearchParams(searchParams);
    Object.entries(patch).forEach(([key, value]) => {
      if (!value) next.delete(key);
      else next.set(key, String(value));
    });
    next.set("page", "1");
    router.push(`?${next.toString()}`);
  };

  const toggleStatus = async (u: User) => {
    try {
      await userApi.setStatus(u.id, u.status !== "ACTIVE");
      toast.success(u.status === "ACTIVE" ? "User deactivated" : "User activated");
      queryClient.invalidateQueries({ queryKey: ["users"] });
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const resetPassword = async () => {
    if (!resetting || newPassword.length < 8) {
      toast.error("Password must be at least 8 characters");
      return;
    }
    try {
      await userApi.resetPassword(resetting.id, newPassword);
      toast.success("Password reset. User must change it on next login.");
      setResetting(null);
      setNewPassword("");
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Users</h1>
          <p className="mt-1 text-sm text-muted-foreground">Manage accounts, roles and department assignments</p>
        </div>
        <Button onClick={() => { setEditing(null); setFormOpen(true); }}>
          <Plus className="h-4 w-4" /> Create user
        </Button>
      </div>

      <Card>
        <CardContent className="space-y-4 p-4">
          <DataTableToolbar
            search={search}
            searchPlaceholder="Search by name, email, username..."
            filters={
              <div className="flex flex-wrap gap-2">
                <Select value={role} onValueChange={(v) => updateParams({ role: v })}>
                  <SelectTrigger className="w-[150px]">
                    <SelectValue placeholder="Role" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">All roles</SelectItem>
                    <SelectItem value="SUPER_ADMIN">Super Admin</SelectItem>
                    <SelectItem value="DEPARTMENT_MANAGER">Manager</SelectItem>
                    <SelectItem value="DEPARTMENT_USER">User</SelectItem>
                  </SelectContent>
                </Select>
                <Select value={departmentId} onValueChange={(v) => updateParams({ departmentId: v })}>
                  <SelectTrigger className="w-[180px]">
                    <SelectValue placeholder="Department" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">All departments</SelectItem>
                    {(departments?.data ?? []).map((d) => (
                      <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            }
          />

          {isLoading ? (
            <div className="space-y-2">
              {[...Array(8)].map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}
            </div>
          ) : error ? (
            <ErrorState message={getErrorMessage(error)} onRetry={() => refetch()} />
          ) : data?.data.length === 0 ? (
            <EmptyState title="No users found" description="Create a user to get started" action={{ label: "Create user", onClick: () => { setEditing(null); setFormOpen(true); } }} />
          ) : (
            <>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>User</TableHead>
                      <TableHead>Employee ID</TableHead>
                      <TableHead>Role</TableHead>
                      <TableHead>Department</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Last login</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data!.data.map((u) => (
                      <TableRow key={u.id}>
                        <TableCell>
                          <div className="flex items-center gap-3">
                            <Avatar className="h-8 w-8">
                              <AvatarFallback>{initials(u.firstName, u.lastName)}</AvatarFallback>
                            </Avatar>
                            <div>
                              <p className="font-medium">{u.fullName}</p>
                              <p className="text-xs text-muted-foreground">{u.email}</p>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="text-sm">{u.employeeId ?? "—"}</TableCell>
                        <TableCell><RoleBadge role={u.role} /></TableCell>
                        <TableCell>
                          <span className="text-sm">{u.departmentName ?? "—"}</span>
                        </TableCell>
                        <TableCell><ActiveBadge active={u.status === "ACTIVE"} /></TableCell>
                        <TableCell className="text-muted-foreground">{formatDate(u.lastLoginAt)}</TableCell>
                        <TableCell>
                          <div className="flex items-center justify-end gap-1">
                            <Button variant="ghost" size="icon" title="Reset password" onClick={() => { setResetting(u); setNewPassword(""); }}>
                              <KeyRound className="h-4 w-4" />
                            </Button>
                            <Button variant="ghost" size="icon" title="Edit" onClick={() => { setEditing(u); setFormOpen(true); }}>
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button variant="ghost" size="icon" title={u.status === "ACTIVE" ? "Deactivate" : "Activate"} onClick={() => setToggling(u)}>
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

      <UserFormDialog open={formOpen} onOpenChange={setFormOpen} user={editing} />

      <ConfirmDialog
        open={Boolean(toggling)}
        onOpenChange={(o) => !o && setToggling(null)}
        title={toggling?.status === "ACTIVE" ? `Deactivate ${toggling?.fullName}?` : `Activate ${toggling?.fullName}?`}
        description={
          toggling?.status === "ACTIVE"
            ? "This user will no longer be able to log in."
            : "This user will regain access."
        }
        confirmLabel={toggling?.status === "ACTIVE" ? "Deactivate" : "Activate"}
        destructive={toggling?.status === "ACTIVE"}
        onConfirm={() => { if (toggling) toggleStatus(toggling); }}
      />

      <Dialog open={Boolean(resetting)} onOpenChange={(o) => !o && setResetting(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reset password for {resetting?.fullName}</DialogTitle>
            <DialogDescription>The user will be forced to change it on next login</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label>New password</Label>
            <Input
              type="password"
              placeholder="Min 8 chars, upper+lower+number"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setResetting(null)}>Cancel</Button>
            <Button onClick={resetPassword}>Reset password</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}