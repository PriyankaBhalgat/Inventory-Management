"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { inventoryApi } from "@/services/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatNumber, getErrorMessage } from "@/lib/utils";
import type { InventoryItem } from "@/types";

export function MovementDialog({
  open,
  onOpenChange,
  item,
  mode,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  item: InventoryItem | null;
  mode: "in" | "out" | "adjust";
}) {
  const queryClient = useQueryClient();
  const [quantity, setQuantity] = useState<number>(1);
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const labels = {
    in: { title: "Stock In", desc: `Add stock to ${item?.name ?? ""}` },
    out: { title: "Stock Out", desc: `Remove stock from ${item?.name ?? ""}` },
    adjust: { title: "Adjust Stock", desc: `Adjust quantity for ${item?.name ?? ""}` },
  }[mode];

  const submit = async () => {
    if (!item || quantity <= 0) return;
    setSubmitting(true);
    try {
      if (mode === "in") await inventoryApi.stockIn(item.id, { quantity, reason });
      else if (mode === "out") await inventoryApi.stockOut(item.id, { quantity, reason });
      else await inventoryApi.adjust(item.id, { quantity, reason });
      toast.success(`${labels.title} completed`);
      queryClient.invalidateQueries({ queryKey: ["inventory"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      onOpenChange(false);
      setQuantity(1);
      setReason("");
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{labels.title}</DialogTitle>
          <DialogDescription>{labels.desc}</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          {item ? (
            <div className="flex items-center justify-between rounded-lg bg-muted/50 p-3">
              <div>
                <p className="text-sm font-medium">{item.name}</p>
                <p className="text-xs text-muted-foreground">{item.sku}</p>
              </div>
              <p className="text-sm font-semibold">
                Current: {formatNumber(item.quantity)} {item.unit}
              </p>
            </div>
          ) : null}
          <div className="space-y-2">
            <Label>Quantity {mode === "adjust" ? "(positive adds, negative removes)" : ""}</Label>
            <Input type="number" value={quantity} onChange={(e) => setQuantity(Number(e.target.value))} />
          </div>
          <div className="space-y-2">
            <Label>Reason</Label>
            <Textarea placeholder="Why is this stock moving?" value={reason} onChange={(e) => setReason(e.target.value)} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={submit} disabled={submitting || quantity <= 0}>
            Confirm {labels.title}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}