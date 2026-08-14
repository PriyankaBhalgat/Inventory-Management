"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Download, FileBarChart, Loader2, Printer } from "lucide-react";
import { reportApi, departmentApi, categoryApi, supplierApi } from "@/services/api";
import { downloadCsv } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ErrorState } from "@/components/error-state";
import { EmptyState } from "@/components/empty-state";
import { formatCurrency, formatNumber, getErrorMessage } from "@/lib/utils";
import type { ReportResult } from "@/types";

const reportTypes = [
  { value: "inventory-summary", label: "Inventory Summary" },
  { value: "department-inventory", label: "Department Inventory" },
  { value: "stock-movement", label: "Stock Movement" },
  { value: "low-stock", label: "Low Stock" },
  { value: "out-of-stock", label: "Out of Stock" },
  { value: "purchase", label: "Purchase Report" },
  { value: "supplier", label: "Supplier Report" },
  { value: "asset", label: "Asset Report" },
  { value: "stock-valuation", label: "Stock Valuation" },
  { value: "transaction-history", label: "Transaction History" },
  { value: "user-activity", label: "User Activity" },
  { value: "department-performance", label: "Department Performance" },
];

function formatCell(value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  return String(value);
}

function isNumericKey(key: string): boolean {
  return /(qty|quantity|total|value|cost|price|rate|count|stock)$/i.test(key);
}

export default function ReportsPage() {
  const [type, setType] = useState("inventory-summary");
  const [departmentId, setDepartmentId] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [supplierId, setSupplierId] = useState("");
  const [status, setStatus] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const { data: departments } = useQuery({ queryKey: ["departments", "all"], queryFn: () => departmentApi.all() });
  const { data: categories } = useQuery({ queryKey: ["categories"], queryFn: () => categoryApi.list({ pageSize: 100 }) });
  const { data: suppliers } = useQuery({ queryKey: ["suppliers"], queryFn: () => supplierApi.list({ pageSize: 100 }) });

  const params: Record<string, unknown> = {
    type,
    departmentId: departmentId || undefined,
    categoryId: categoryId || undefined,
    supplierId: supplierId || undefined,
    status: status || undefined,
    from: from || undefined,
    to: to || undefined,
  };

  const { data: result, isLoading, error, refetch } = useQuery({
    queryKey: ["reports", params],
    queryFn: () => reportApi.run(params),
    enabled: Boolean(type),
  });

  const report: ReportResult | undefined = result?.data;

  const exportCsv = async () => {
    try {
      await downloadCsv(`/reports/export.csv?${new URLSearchParams(
        Object.entries(params).filter(([, v]) => v !== undefined) as [string, string][]
      ).toString()}`, `report-${type}`);
      toast.success("Export downloaded");
    } catch {
      toast.error("Export failed");
    }
  };

  const printReport = () => {
    window.print();
  };

  return (
    <div className="space-y-6 print:space-y-2">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between print:hidden">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Reports</h1>
          <p className="mt-1 text-sm text-muted-foreground">Generate and export organization reports</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={printReport}>
            <Printer className="h-4 w-4" /> Print
          </Button>
          <Button variant="outline" onClick={exportCsv}>
            <Download className="h-4 w-4" /> Export CSV
          </Button>
        </div>
      </div>

      <Card className="print:hidden">
        <CardContent className="p-4">
          <div className="grid gap-3 md:grid-cols-3 xl:grid-cols-6">
            <div className="space-y-2">
              <Label>Report type</Label>
              <Select value={type} onValueChange={setType}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {reportTypes.map((r) => (
                    <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Department</Label>
              <Select value={departmentId} onValueChange={setDepartmentId}>
                <SelectTrigger><SelectValue placeholder="All" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All departments</SelectItem>
                  {(departments?.data ?? []).map((d) => (
                    <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Category</Label>
              <Select value={categoryId} onValueChange={setCategoryId}>
                <SelectTrigger><SelectValue placeholder="All" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All categories</SelectItem>
                  {(categories?.data ?? []).map((c) => (
                    <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Supplier</Label>
              <Select value={supplierId} onValueChange={setSupplierId}>
                <SelectTrigger><SelectValue placeholder="All" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All suppliers</SelectItem>
                  {(suppliers?.data ?? []).map((s) => (
                    <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>From</Label>
              <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>To</Label>
              <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
            </div>
          </div>
        </CardContent>
      </Card>

      {isLoading ? (
        <Card>
          <CardContent className="space-y-2 p-4">
            {[...Array(8)].map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}
          </CardContent>
        </Card>
      ) : error ? (
        <ErrorState message={getErrorMessage(error)} onRetry={() => refetch()} />
      ) : !report || report.rows.length === 0 ? (
        <Card>
          <CardContent>
            <EmptyState
              icon={FileBarChart}
              title="No data for this report"
              description="Try adjusting the filters or date range"
            />
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader className="print:hidden">
            <CardTitle className="flex items-center gap-2 text-base">
              {reportTypes.find((r) => r.value === report.type)?.label}
              <span className="text-xs font-normal text-muted-foreground">
                Generated {new Date(report.generatedAt).toLocaleString()} · {formatNumber(report.rows.length)} rows
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            {report.summary ? (
              <div className="mb-4 grid gap-3 sm:grid-cols-3">
                {Object.entries(report.summary).map(([key, value]) => (
                  <div key={key} className="rounded-lg bg-muted/50 p-3">
                    <p className="text-xs capitalize text-muted-foreground">{key.replace(/([A-Z])/g, " $1")}</p>
                    <p className="mt-0.5 text-lg font-semibold">
                      {isNumericKey(key) ? formatCurrency(value as number) : formatNumber(value as number)}
                    </p>
                  </div>
                ))}
              </div>
            ) : null}
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    {Object.keys(report.rows[0]).map((key) => (
                      <TableHead key={key} className="capitalize">
                        {key.replace(/([A-Z])/g, " $1")}
                      </TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {report.rows.map((row, i) => (
                    <TableRow key={i}>
                      {Object.entries(row).map(([key, value]) => (
                        <TableCell key={key}>
                          {isNumericKey(key) && typeof value === "number"
                            ? formatCurrency(value)
                            : formatCell(value)}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}