"use client";

import { supplierApi } from "@/services/api";
import { ReferencePage } from "@/features/reference/reference-page";

export default function SuppliersPage() {
  return (
    <ReferencePage
      kind="suppliers"
      api={supplierApi}
      title="Suppliers"
      description="Manage the vendors you purchase inventory from"
    />
  );
}
