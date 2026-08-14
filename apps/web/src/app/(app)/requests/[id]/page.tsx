"use client";

import { useParams, useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowLeft, Check, PackageCheck, Send, X } from "lucide-react";
import { requestApi } from "@/services/api";
import { useAuthStore, canManageApprovals } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/error-state";
import { RequestStatusBadge, PriorityBadge } from "@/components/status-badges";
import { formatDateTime, formatNumber, getErrorMessage } from "@/lib/utils";

export default function RequestDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const canApprove = canManageApprovals(user);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["requests", params.id],
    queryFn: () => requestApi.get(params.id),
  });

  const request = data?.data;

  const act = async (action: "approve" | "reject" | "submit" | "cancel" | "fulfill") => {
    if (!request) return;
    try {
      if (action === "reject") {
        const reason = window.prompt("Rejection reason:");
        if (!reason) return;
        await requestApi.reject(request.id, reason);
      } else if (action === "approve") await requestApi.approve(request.id);
      else if (action === "submit") await requestApi.submit(request.id);
      else if (action === "cancel") await requestApi.cancel(request.id);
      else await requestApi.fulfill(request.id);
      toast.success("Request updated");
      queryClient.invalidateQueries({ queryKey: ["requests", request.id] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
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

  if (error || !request) {
    return <ErrorState message={getErrorMessage(error ?? new Error("Request not found"))} onRetry={() => refetch()} />;
  }

  const meta = [
    { label: "Requester", value: request.requester ? `${request.requester.firstName} ${request.requester.lastName}` : "—" },
    { label: "Department", value: request.department?.name ?? "—" },
    { label: "Type", value: request.type.toLowerCase().replace(/_/g, " ") },
    { label: "Created", value: formatDateTime(request.createdAt) },
    { label: "Approved by", value: request.approvedBy ? `${request.approvedBy.firstName} ${request.approvedBy.lastName}` : "—" },
    { label: "Approved at", value: formatDateTime(request.approvedAt) },
    { label: "Fulfilled", value: formatDateTime(request.fulfilledAt) },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => router.push("/requests")}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-semibold tracking-tight">{request.requestNumber}</h1>
              <RequestStatusBadge status={request.status} />
            </div>
            <p className="text-sm text-muted-foreground">
              {request.department?.name} · <PriorityBadge priority={request.priority} />
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {request.status === "DRAFT" ? (
            <>
              <Button variant="outline" onClick={() => act("cancel")}>Cancel</Button>
              <Button onClick={() => act("submit")}>
                <Send className="h-4 w-4" /> Submit
              </Button>
            </>
          ) : null}
          {request.status === "PENDING" && canApprove ? (
            <>
              <Button variant="outline" className="text-destructive" onClick={() => act("reject")}>
                <X className="h-4 w-4" /> Reject
              </Button>
              <Button className="bg-success text-white hover:bg-success/90" onClick={() => act("approve")}>
                <Check className="h-4 w-4" /> Approve
              </Button>
            </>
          ) : null}
          {request.status === "APPROVED" && canApprove ? (
            <Button onClick={() => act("fulfill")}>
              <PackageCheck className="h-4 w-4" /> Fulfill
            </Button>
          ) : null}
        </div>
      </div>

      {request.rejectionReason ? (
        <Card className="border-destructive/40 bg-destructive/5">
          <CardContent className="p-4">
            <p className="text-sm font-medium text-destructive">Rejection reason</p>
            <p className="mt-1 text-sm">{request.rejectionReason}</p>
          </CardContent>
        </Card>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Requested items</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {request.items?.map((item) => (
                <div key={item.id} className="flex items-center justify-between rounded-lg border p-3">
                  <div>
                    <p className="text-sm font-medium">{item.itemName}</p>
                    <p className="text-xs text-muted-foreground">
                      {item.item?.sku ?? "No linked item"} · {item.unit}
                    </p>
                  </div>
                  <Badge variant="secondary" className="text-sm">
                    {formatNumber(item.quantity)} {item.unit}
                  </Badge>
                </div>
              ))}
            </div>
            {request.reason ? (
              <p className="mt-4 rounded-lg bg-muted/50 p-3 text-sm text-muted-foreground">
                <span className="font-medium text-foreground">Reason: </span>
                {request.reason}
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