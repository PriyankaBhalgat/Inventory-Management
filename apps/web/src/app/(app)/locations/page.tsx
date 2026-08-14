"use client";

import { locationApi } from "@/services/api";
import { ReferencePage } from "@/features/reference/reference-page";

export default function LocationsPage() {
  return (
    <ReferencePage
      kind="locations"
      api={locationApi}
      title="Locations"
      description="Track where inventory is physically stored"
    />
  );
}
