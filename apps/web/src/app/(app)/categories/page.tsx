"use client";

import { categoryApi } from "@/services/api";
import { ReferencePage } from "@/features/reference/reference-page";

export default function CategoriesPage() {
  return (
    <ReferencePage
      kind="categories"
      api={categoryApi}
      title="Categories"
      description="Organize inventory into categories"
    />
  );
}
