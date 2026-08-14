"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Download } from "lucide-react";
import { inventoryApi } from "@/services/api";
import { downloadCsv } from "@/lib/api";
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
import { Skeleton } from "@/components/ui/skeleton";
import { DataTableToolbar } from "@/components/data-table-toolbar";
import { Pagination } from "@/components/pagination";
import { EmptyState } from "@/components/empty-state";
import { ErrorState } from "@/components/error-state";
import { TransactionTypeBadge } from "@/components/status-badges";
import { formatDateTime, formatNumber, getErrorMessage } from "@/lib/utils";
import { toast } from "sonner";

export default function TransactionsPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const page = Math.max(1, Number(searchParams.get("page") ?? 1));
  const pageSize = Math.max(1, Number(searchParams.get("pageSize") ?? 10));
  const search = searchParams.get("search") ?? "";
  const type = searchParams.get("type") ?? "";
  const from = searchParams.get("from") ?? "";
  const to = searchParams.get("to") ?? "";

  const params: Record<string, unknown> = { page, pageSize, search, type, from, to };

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["transactions", params],
    queryFn: () => inventoryApi.transactions(params),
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

  const exportCsv = async () => {
    try {
      await downloadCsv(`/reports/export.csv?type=transaction-history`, "transactions");
      toast.success("Export started");
    } catch {
      toast.error("Export failed");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Transactions</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Every stock movement is recorded here
          </p>
        </div>
        <Button variant="outline" onClick={exportCsv}>
          <Download className="h-4 w-4" /> Export
        </Button>
      </div>

      <Card>
        <CardContent className="space-y-4 p-4">
          <DataTableToolbar
            search={search}
            searchPlaceholder="Search by item or reference..."
            filters={
              <div className="flex flex-wrap items-center gap-2">
                <Select value={type} onValueChange={(v) => updateParams({ type: v })}>
                  <SelectTrigger className="w-[150px]">
                    <SelectValue placeholder="Type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">All types</SelectItem>
                    <SelectItem value="STOCK_IN">Stock In</SelectItem>
                    <SelectItem value="STOCK_OUT">Stock Out</SelectItem>
                    <SelectItem value="TRANSFER">Transfer</SelectItem>
                    <SelectItem value="ADJUSTMENT">Adjustment</SelectItem>
                    <SelectItem value="RETURN">Return</SelectItem>
                    <SelectItem value="DAMAGED">Damaged</SelectItem>
                    <SelectItem value="LOST">Lost</SelectItem>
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
              {[...Array(8)].map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}
            </div>
          ) : error ? (
            <ErrorState message={getErrorMessage(error)} onRetry={() => refetch()} />
          ) : data?.data.length === 0 ? (
            <EmptyState title="No transactions" description="Stock movements will appear here" />
          ) : (
            <>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Item</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Department</TableHead>
                      <TableHead className="text-right">Qty</TableHead>
                      <TableHead className="text-right">Before → After</TableHead>
                      <TableHead>User</TableHead>
                      <TableHead>Reference</TableHead>
                      <TableHead>Date</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data!.data.map((t) => (
                      <TableRow key={t.id}>
                        <TableCell>
                          <p className="font-medium">{t.item?.name ?? "—"}</p>
                          <p className="text-xs text-muted-foreground">{t.item?.sku}</p>
                        </TableCell>
                        <TableCell><TransactionTypeBadge type={t.type} /></TableCell>
                        <TableCell>
                          <span className="text-sm">{t.department?.code ?? "—"}</span>
                        </TableCell>
                        <TableCell className="text-right font-medium">{formatNumber(t.quantity)}</TableCell>
                        <TableCell className="text-right text-muted-foreground">
                          {formatNumber(t.previousQuantity)} → <span className="font-medium text-foreground">{formatNumber(t.newQuantity)}</span>
                        </TableCell>
                        <TableCell>
                          {t.user ? `${t.user.firstName} ${t.user.lastName}` : "—"}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">{t.reference ?? "—"}</TableCell>
                        <TableCell className="text-muted-foreground">{formatDateTime(t.createdAt)}</TableCell>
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