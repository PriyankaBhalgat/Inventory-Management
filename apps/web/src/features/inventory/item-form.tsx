"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { inventoryApi, categoryApi, supplierApi, locationApi, departmentApi } from "@/services/api";
import { useAuthStore } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { InventoryItem } from "@/types";
import { getErrorMessage } from "@/lib/utils";

const itemSchema = z
  .object({
    sku: z.string().min(1, "SKU is required").max(64),
    name: z.string().min(1, "Item name is required").max(200),
    categoryId: z.string().optional(),
    subcategory: z.string().max(100).optional(),
    description: z.string().max(2000).optional(),
    brand: z.string().max(100).optional(),
    model: z.string().max(100).optional(),
    serialNumber: z.string().max(100).optional(),
    unit: z.string().max(20).default("pcs"),
    quantity: z.coerce.number().int().min(0).max(1_000_000),
    minStockLevel: z.coerce.number().int().min(0).max(1_000_000),
    maxStockLevel: z.coerce.number().int().min(0).max(1_000_000),
    unitCost: z.coerce.number().min(0).max(1_000_000_000),
    supplierId: z.string().optional(),
    locationId: z.string().optional(),
    departmentId: z.string().optional(),
    purchaseDate: z.string().optional(),
    warrantyExpiry: z.string().optional(),
  })
  .refine((d) => d.maxStockLevel >= d.minStockLevel, {
    message: "Max stock must be >= min stock",
    path: ["maxStockLevel"],
  });

type ItemForm = z.infer<typeof itemSchema>;

interface ItemFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  item?: InventoryItem | null;
}

export function ItemFormDialog({ open, onOpenChange, item }: ItemFormDialogProps) {
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const isAdmin = user?.role === "SUPER_ADMIN";
  const isEdit = Boolean(item);

  const { data: categories } = useQuery({ queryKey: ["categories"], queryFn: () => categoryApi.list({ pageSize: 100 }) });
  const { data: suppliers } = useQuery({ queryKey: ["suppliers"], queryFn: () => supplierApi.list({ pageSize: 100 }) });
  const { data: locations } = useQuery({ queryKey: ["locations"], queryFn: () => locationApi.list({ pageSize: 100 }) });
  const { data: departments } = useQuery({
    queryKey: ["departments", "all"],
    queryFn: () => departmentApi.all(),
    enabled: isAdmin,
  });

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<ItemForm>({
    resolver: zodResolver(itemSchema),
    defaultValues: {
      sku: "",
      name: "",
      categoryId: "",
      subcategory: "",
      description: "",
      brand: "",
      model: "",
      serialNumber: "",
      unit: "pcs",
      quantity: 0,
      minStockLevel: 0,
      maxStockLevel: 0,
      unitCost: 0,
      supplierId: "",
      locationId: "",
      departmentId: user?.departmentId ?? "",
      purchaseDate: "",
      warrantyExpiry: "",
    },
  });

  const onSubmit = async (values: ItemForm) => {
    const payload = {
      ...values,
      categoryId: values.categoryId || null,
      supplierId: values.supplierId || null,
      locationId: values.locationId || null,
      departmentId: values.departmentId || null,
      purchaseDate: values.purchaseDate || null,
      warrantyExpiry: values.warrantyExpiry || null,
    };
    try {
      if (item) {
        await inventoryApi.update(item.id, payload);
        toast.success("Item updated");
      } else {
        await inventoryApi.create(payload);
        toast.success("Item created");
      }
      queryClient.invalidateQueries({ queryKey: ["inventory"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      onOpenChange(false);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { onOpenChange(o); if (!o) reset(); }}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit item" : "Add inventory item"}</DialogTitle>
          <DialogDescription>
            {isEdit ? `Editing ${item?.sku}` : "Create a new inventory record"}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>SKU *</Label>
              <Input placeholder="IT-LAP-001" {...register("sku")} />
              {errors.sku ? <p className="text-xs text-destructive">{errors.sku.message}</p> : null}
            </div>
            <div className="space-y-2">
              <Label>Item name *</Label>
              <Input placeholder={"MacBook Pro 14\""} {...register("name")} />
              {errors.name ? <p className="text-xs text-destructive">{errors.name.message}</p> : null}
            </div>
            <div className="space-y-2">
              <Label>Category</Label>
              <Select value={watch("categoryId")} onValueChange={(v) => setValue("categoryId", v)}>
                <SelectTrigger><SelectValue placeholder="Select category" /></SelectTrigger>
                <SelectContent>
                  {(categories?.data ?? []).map((c) => (
                    <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Subcategory</Label>
              <Input placeholder="Laptops" {...register("subcategory")} />
            </div>
            <div className="space-y-2">
              <Label>Brand</Label>
              <Input placeholder="Apple" {...register("brand")} />
            </div>
            <div className="space-y-2">
              <Label>Model</Label>
              <Input placeholder="MBP14-M3" {...register("model")} />
            </div>
            <div className="space-y-2">
              <Label>Serial number</Label>
              <Input placeholder="C02XK3L7QH1" {...register("serialNumber")} />
            </div>
            <div className="space-y-2">
              <Label>Unit</Label>
              <Input placeholder="pcs" {...register("unit")} />
            </div>
            <div className="space-y-2">
              <Label>Quantity *</Label>
              <Input type="number" min={0} {...register("quantity")} />
              {errors.quantity ? <p className="text-xs text-destructive">{errors.quantity.message}</p> : null}
            </div>
            <div className="space-y-2">
              <Label>Unit cost ($)</Label>
              <Input type="number" min={0} step="0.01" {...register("unitCost")} />
            </div>
            <div className="space-y-2">
              <Label>Minimum stock level</Label>
              <Input type="number" min={0} {...register("minStockLevel")} />
            </div>
            <div className="space-y-2">
              <Label>Maximum stock level</Label>
              <Input type="number" min={0} {...register("maxStockLevel")} />
              {errors.maxStockLevel ? <p className="text-xs text-destructive">{errors.maxStockLevel.message}</p> : null}
            </div>
            <div className="space-y-2">
              <Label>Supplier</Label>
              <Select value={watch("supplierId")} onValueChange={(v) => setValue("supplierId", v)}>
                <SelectTrigger><SelectValue placeholder="Select supplier" /></SelectTrigger>
                <SelectContent>
                  {(suppliers?.data ?? []).map((s) => (
                    <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Location</Label>
              <Select value={watch("locationId")} onValueChange={(v) => setValue("locationId", v)}>
                <SelectTrigger><SelectValue placeholder="Select location" /></SelectTrigger>
                <SelectContent>
                  {(locations?.data ?? []).map((l) => (
                    <SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {isAdmin ? (
              <div className="space-y-2">
                <Label>Department</Label>
                <Select value={watch("departmentId")} onValueChange={(v) => setValue("departmentId", v)}>
                  <SelectTrigger><SelectValue placeholder="Select department" /></SelectTrigger>
                  <SelectContent>
                    {(departments?.data ?? []).map((d) => (
                      <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ) : null}
            <div className="space-y-2">
              <Label>Purchase date</Label>
              <Input type="date" {...register("purchaseDate")} />
            </div>
            <div className="space-y-2">
              <Label>Warranty expiry</Label>
              <Input type="date" {...register("warrantyExpiry")} />
            </div>
          </div>
          <div className="space-y-2">
            <Label>Description</Label>
            <Textarea placeholder="Optional description" rows={3} {...register("description")} />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {isEdit ? "Save changes" : "Create item"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}