"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Boxes,
  ClipboardList,
  DollarSign,
  PackageX,
  Box,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from "recharts";
import { dashboardApi, inventoryApi } from "@/services/api";
import { useAuthStore } from "@/lib/auth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { TransactionTypeBadge, InventoryStatusBadge } from "@/components/status-badges";
import { formatCurrency, formatDateTime, formatNumber, getErrorMessage } from "@/lib/utils";
import { ErrorState } from "@/components/error-state";

const stockStatusColors: Record<string, string> = {
  IN_STOCK: "hsl(152 76% 40%)",
  LOW_STOCK: "hsl(32 95% 44%)",
  OUT_OF_STOCK: "hsl(0 72% 51%)",
  DAMAGED: "hsl(262 83% 58%)",
};

export default function DashboardPage() {
  const user = useAuthStore((s) => s.user);

  const { data: stats, isLoading, error, refetch } = useQuery({
    queryKey: ["dashboard", "stats"],
    queryFn: () => dashboardApi.stats(),
  });

  const { data: items } = useQuery({
    queryKey: ["inventory", "dashboard-chart"],
    queryFn: () => inventoryApi.list({ page: 1, pageSize: 100 }),
  });

  if (error) return <ErrorState message={getErrorMessage(error)} onRetry={() => refetch()} />;

  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

  const statusCounts = (items?.data ?? []).reduce<Record<string, number>>((acc, item) => {
    acc[item.status] = (acc[item.status] ?? 0) + 1;
    return acc;
  }, {});

  const donutData = Object.entries(statusCounts).map(([name, value]) => ({ name, value }));

  const kpis = [
    {
      label: "Total Items",
      value: stats ? formatNumber(stats.data.totalItems) : "—",
      sub: user?.departmentName ?? "All departments",
      icon: Boxes,
      color: "bg-primary/10 text-primary",
    },
    {
      label: "Total Value",
      value: stats ? formatCurrency(stats.data.totalValue) : "—",
      sub: "Stock valuation",
      icon: DollarSign,
      color: "bg-success/10 text-success",
    },
    {
      label: "Low Stock",
      value: stats ? formatNumber(stats.data.lowStock) : "—",
      sub: "Items below minimum",
      icon: AlertTriangle,
      color: "bg-warning/10 text-warning",
    },
    {
      label: "Pending Requests",
      value: stats ? formatNumber(stats.data.pendingRequests) : "—",
      sub: "Awaiting approval",
      icon: ClipboardList,
      color: "bg-destructive/10 text-destructive",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {greeting}, {user?.firstName}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {user?.departmentName
              ? `Here's what's happening in the ${user.departmentName}.`
              : "Here's what's happening across the organization."}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" asChild>
            <Link href="/requests">Requests</Link>
          </Button>
          <Button size="sm" asChild>
            <Link href="/inventory?new=1">Add item</Link>
          </Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((kpi) => (
          <Card key={kpi.label}>
            <CardContent className="p-6">
              {isLoading ? (
                <Skeleton className="h-20 w-full" />
              ) : (
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm text-muted-foreground">{kpi.label}</p>
                    <p className="mt-1.5 text-2xl font-semibold tracking-tight">{kpi.value}</p>
                    <p className="mt-1 text-xs text-muted-foreground">{kpi.sub}</p>
                  </div>
                  <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${kpi.color}`}>
                    <kpi.icon className="h-5 w-5" />
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle className="text-base">Inventory Activity</CardTitle>
            <Badge variant="secondary">Last 100 items</Badge>
          </CardHeader>
          <CardContent>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={(items?.data ?? []).slice().reverse()}>
                  <defs>
                    <linearGradient id="valueGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="hsl(243 75% 59%)" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="hsl(243 75% 59%)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" vertical={false} />
                  <XAxis dataKey="name" hide />
                  <YAxis className="text-xs" />
                  <RechartsTooltip
                    formatter={(value: number) => [formatNumber(value), "Quantity"]}
                    contentStyle={{
                      borderRadius: 8,
                      border: "1px solid hsl(var(--border))",
                      background: "hsl(var(--popover))",
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="quantity"
                    stroke="hsl(243 75% 59%)"
                    strokeWidth={2}
                    fill="url(#valueGradient)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Stock Status</CardTitle>
          </CardHeader>
          <CardContent>
            {donutData.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">No data</p>
            ) : (
              <>
                <div className="h-52">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={donutData}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={50}
                        outerRadius={80}
                        paddingAngle={3}
                      >
                        {donutData.map((entry) => (
                          <Cell key={entry.name} fill={stockStatusColors[entry.name] ?? "hsl(215 16% 47%)"} />
                        ))}
                      </Pie>
                      <RechartsTooltip
                        contentStyle={{
                          borderRadius: 8,
                          border: "1px solid hsl(var(--border))",
                          background: "hsl(var(--popover))",
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="mt-2 space-y-1.5">
                  {donutData.map((d) => (
                    <div key={d.name} className="flex items-center justify-between text-sm">
                      <span className="flex items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ background: stockStatusColors[d.name] ?? "hsl(215 16% 47%)" }}
                        />
                        <span className="capitalize text-muted-foreground">
                          {d.name.toLowerCase().replace(/_/g, " ")}
                        </span>
                      </span>
                      <span className="font-medium">{d.value}</span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle className="text-base">Recent Transactions</CardTitle>
            <Button variant="ghost" size="sm" asChild>
              <Link href="/transactions">
                View all <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="space-y-2">
                {[...Array(5)].map((_, i) => (
                  <Skeleton key={i} className="h-12 w-full" />
                ))}
              </div>
            ) : stats?.data.recentTransactions.length ? (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Item</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead className="text-right">Qty</TableHead>
                    <TableHead>Date</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {stats.data.recentTransactions.map((t) => (
                    <TableRow key={t.id}>
                      <TableCell className="max-w-[160px] truncate font-medium">{t.item?.name}</TableCell>
                      <TableCell>
                        <TransactionTypeBadge type={t.type} />
                      </TableCell>
                      <TableCell className="text-right font-medium">
                        {t.type === "STOCK_IN" || t.type === "RETURN" ? (
                          <span className="inline-flex items-center gap-1 text-success">
                            <ArrowUpRight className="h-3.5 w-3.5" />
                            {t.quantity}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-warning">
                            <ArrowDownRight className="h-3.5 w-3.5" />
                            {t.quantity}
                          </span>
                        )}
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

        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle className="text-base">Low Stock Alerts</CardTitle>
            <Button variant="ghost" size="sm" asChild>
              <Link href="/inventory?lowStock=true">
                View all <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="space-y-2">
                {[...Array(5)].map((_, i) => (
                  <Skeleton key={i} className="h-12 w-full" />
                ))}
              </div>
            ) : stats?.data.lowStockItems.length ? (
              <div className="space-y-1">
                {stats.data.lowStockItems.map((item) => (
                  <Link
                    key={item.id}
                    href={`/inventory/${item.id}`}
                    className="flex items-center justify-between gap-3 rounded-lg border p-3 transition-colors hover:bg-muted/50"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                          item.status === "OUT_OF_STOCK"
                            ? "bg-destructive/10 text-destructive"
                            : "bg-warning/10 text-warning"
                        }`}
                      >
                        {item.status === "OUT_OF_STOCK" ? (
                          <PackageX className="h-4 w-4" />
                        ) : (
                          <Box className="h-4 w-4" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">{item.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {item.department?.name ?? ""} · {item.sku}
                        </p>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="text-sm font-semibold">
                        {item.quantity}
                        <span className="text-xs font-normal text-muted-foreground"> / {item.minStockLevel} min</span>
                      </span>
                      <InventoryStatusBadge status={item.status} />
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2 py-8 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-success/10">
                  <Boxes className="h-6 w-6 text-success" />
                </div>
                <p className="text-sm font-medium">All stock levels are healthy</p>
                <p className="text-xs text-muted-foreground">No low or out-of-stock items</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}