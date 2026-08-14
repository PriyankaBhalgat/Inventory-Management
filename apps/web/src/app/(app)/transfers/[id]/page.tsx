"use client";

import { useParams, useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowLeft, Check, PackageCheck, X } from "lucide-react";
import { transferApi } from "@/services/api";
import { useAuthStore, canManageApprovals } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/error-state";
import { TransferStatusBadge } from "@/components/status-badges";
import { formatDateTime, formatNumber, getErrorMessage } from "@/lib/utils";

export default function TransferDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const canApprove = canManageApprovals(user);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["transfers", params.id],
    queryFn: () => transferApi.get(params.id),
  });

  const transfer = data?.data;

  const act = async (action: "approve" | "reject" | "receive") => {
    if (!transfer) return;
    try {
      if (action === "reject") {
        const reason = window.prompt("Rejection reason:");
        if (!reason) return;
        await transferApi.reject(transfer.id, reason);
      } else if (action === "approve") await transferApi.approve(transfer.id);
      else await transferApi.receive(transfer.id);
      toast.success("Transfer updated");
      queryClient.invalidateQueries({ queryKey: ["transfers", transfer.id] });
      queryClient.invalidateQueries({ queryKey: ["inventory"] });
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (error || !transfer) {
    return <ErrorState message={getErrorMessage(error ?? new Error("Transfer not found"))} onRetry={() => refetch()} />;
  }

  const meta = [
    { label: "Source department", value: transfer.sourceDepartment?.name ?? "—" },
    { label: "Destination department", value: transfer.destinationDepartment?.name ?? "—" },
    { label: "Created by", value: transfer.createdBy ? `${transfer.createdBy.firstName} ${transfer.createdBy.lastName}` : "—" },
    { label: "Created", value: formatDateTime(transfer.createdAt) },
    { label: "Approved by", value: transfer.approvedBy ? `${transfer.approvedBy.firstName} ${transfer.approvedBy.lastName}` : "—" },
    { label: "Approved at", value: formatDateTime(transfer.approvedAt) },
    { label: "Received by", value: transfer.receivedBy ? `${transfer.receivedBy.firstName} ${transfer.receivedBy.lastName}` : "—" },
    { label: "Received at", value: formatDateTime(transfer.receivedAt) },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => router.push("/transfers")}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-semibold tracking-tight">{transfer.transferNumber}</h1>
              <TransferStatusBadge status={transfer.status} />
            </div>
            <p className="text-sm text-muted-foreground">
              {transfer.sourceDepartment?.code} → {transfer.destinationDepartment?.code}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {transfer.status === "PENDING" && canApprove ? (
            <>
              <Button variant="outline" className="text-destructive" onClick={() => act("reject")}>
                <X className="h-4 w-4" /> Reject
              </Button>
              <Button className="bg-success text-white hover:bg-success/90" onClick={() => act("approve")}>
                <Check className="h-4 w-4" /> Approve
              </Button>
            </>
          ) : null}
          {transfer.status === "APPROVED" && canApprove ? (
            <Button onClick={() => act("receive")}>
              <PackageCheck className="h-4 w-4" /> Receive items
            </Button>
          ) : null}
        </div>
      </div>

      {transfer.rejectionReason ? (
        <Card className="border-destructive/40 bg-destructive/5">
          <CardContent className="p-4">
            <p className="text-sm font-medium text-destructive">Rejection reason</p>
            <p className="mt-1 text-sm">{transfer.rejectionReason}</p>
          </CardContent>
        </Card>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Transfer items</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {transfer.items?.map((item) => (
                <div key={item.id} className="flex items-center justify-between rounded-lg border p-3">
                  <div>
                    <p className="text-sm font-medium">{item.item?.name ?? "Unknown item"}</p>
                    <p className="text-xs text-muted-foreground">
                      {item.item?.sku ?? ""} · {item.item?.unit ?? ""}
                    </p>
                  </div>
                  <Badge variant="secondary" className="text-sm">
                    {formatNumber(item.quantity)} {item.item?.unit ?? "pcs"}
                  </Badge>
                </div>
              ))}
            </div>
            {transfer.reason ? (
              <p className="mt-4 rounded-lg bg-muted/50 p-3 text-sm text-muted-foreground">
                <span className="font-medium text-foreground">Reason: </span>
                {transfer.reason}
              </p>
            ) : null}
            {transfer.notes ? (
              <p className="mt-2 rounded-lg bg-muted/50 p-3 text-sm text-muted-foreground">
                <span className="font-medium text-foreground">Notes: </span>
                {transfer.notes}
              </p>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Details</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="space-y-2.5">
              {meta.map((row) => (
                <div key={row.label} className="flex justify-between gap-4 text-sm">
                  <dt className="text-muted-foreground">{row.label}</dt>
                  <dd className="text-right font-medium">{row.value}</dd>
                </div>
              ))}
            </dl>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}