"use client";

import { useQuery } from "@tanstack/react-query";
import { useParams } from "next/navigation";
import { inventoryApi } from "@/services/api";
import { ItemDetailContent } from "@/features/inventory/item-detail";
import { ErrorState } from "@/components/error-state";
import { getErrorMessage } from "@/lib/utils";

export default function InventoryDetailPage() {
  const params = useParams<{ id: string }>();

  const { error } = useQuery({
    queryKey: ["inventory", params.id],
    queryFn: () => inventoryApi.get(params.id),
  });

  if (error) return <ErrorState message={getErrorMessage(error)} />;

  return <ItemDetailContent />;
}