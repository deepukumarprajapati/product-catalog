"use client";

import type { ReactNode } from "react";
import { useParams } from "next/navigation";
import { CatalogShell } from "../../catalog-shell";

export default function CatalogLayout({ children }: { children: ReactNode }) {
  const params = useParams<{ catalogSlug: string }>();
  return <CatalogShell catalogSlug={params.catalogSlug}>{children}</CatalogShell>;
}
