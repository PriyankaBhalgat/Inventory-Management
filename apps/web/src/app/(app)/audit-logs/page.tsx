"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ScrollText } from "lucide-react";
import { auditApi } from "@/services/api";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import { Badge } from "@/components/ui/badge";
import { DataTableToolbar } from "@/components/data-table-toolbar";
import { Pagination } from "@/components/pagination";
import { EmptyState } from "@/components/empty-state";
import { ErrorState } from "@/components/error-state";
import { formatDateTime, getErrorMessage } from "@/lib/utils";

export default function AuditLogsPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const page = Math.max(1, Number(searchParams.get("page") ?? 1));
  const pageSize = Math.max(1, Number(searchParams.get("pageSize") ?? 10));
  const module = searchParams.get("module") ?? "";
  const action = searchParams.get("action") ?? "";
  const from = searchParams.get("from") ?? "";
  const to = searchParams.get("to") ?? "";

  const params: Record<string, unknown> = { page, pageSize, module, action, from, to };

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["audit-logs", params],
    queryFn: () => auditApi.list(params),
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

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Audit Logs</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Immutable record of every action in the system
        </p>
      </div>

      <Card>
        <CardContent className="space-y-4 p-4">
          <DataTableToolbar
            searchPlaceholder="Audit logs (immutable)"
            filters={
              <div className="flex flex-wrap gap-2">
                <Select value={module} onValueChange={(v) => updateParams({ module: v })}>
                  <SelectTrigger className="w-[140px]">
                    <SelectValue placeholder="Module" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">All modules</SelectItem>
                    {["inventory", "requests", "transfers", "assets", "users", "departments", "categories", "suppliers", "locations", "auth", "reports"].map((m) => (
                      <SelectItem key={m} value={m}>{m}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select value={action} onValueChange={(v) => updateParams({ action: v })}>
                  <SelectTrigger className="w-[140px]">
                    <SelectValue placeholder="Action" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">All actions</SelectItem>
                    {["CREATE", "UPDATE", "DELETE", "LOGIN", "LOGOUT", "APPROVE", "REJECT", "STOCK_IN", "STOCK_OUT", "ADJUSTMENT", "TRANSFER", "ASSIGN", "RESET_PASSWORD", "EXPORT"].map((a) => (
                      <SelectItem key={a} value={a}>{a.replace(/_/g, " ")}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Input type="date" className="h-9 w-[140px]" value={from} onChange={(e) => updateParams({ from: e.target.value })} />
                <span className="text-xs text-muted-foreground">to</span>
                <Input type="date" className="h-9 w-[140px]" value={to} onChange={(e) => updateParams({ to: e.target.value })} />
              </div>
            }
          />

          {isLoading ? (
            <div className="space-y-2">
              {[...Array(10)].map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}
            </div>
          ) : error ? (
            <ErrorState message={getErrorMessage(error)} onRetry={() => refetch()} />
          ) : data?.data.length === 0 ? (
            <EmptyState icon={ScrollText} title="No audit records" description="Actions will be recorded here" />
          ) : (
            <>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>User</TableHead>
                      <TableHead>Action</TableHead>
                      <TableHead>Module</TableHead>
                      <TableHead>Record</TableHead>
                      <TableHead>IP</TableHead>
                      <TableHead>Date</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data!.data.map((log) => (
                      <TableRow key={log.id}>
                        <TableCell>
                          <p className="font-medium">
                            {log.user ? `${log.user.firstName} ${log.user.lastName}` : "—"}
                          </p>
                          <p className="text-xs text-muted-foreground">{log.user?.email}</p>
                        </TableCell>
                        <TableCell>
                          <Badge variant={log.action === "DELETE" ? "destructive" : log.action === "CREATE" ? "success" : "secondary"}>
                            {log.action.replace(/_/g, " ")}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-sm capitalize">{log.module}</TableCell>
                        <TableCell className="max-w-[180px] truncate text-xs text-muted-foreground" title={log.recordId ?? undefined}>
                          {log.recordId ? log.recordId.slice(0, 8) : "—"}
                        </TableCell>
                        <TableCell className="text-xs">{log.ipAddress ?? "—"}</TableCell>
                        <TableCell className="text-muted-foreground">{formatDateTime(log.createdAt)}</TableCell>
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
    </div>
  );
}