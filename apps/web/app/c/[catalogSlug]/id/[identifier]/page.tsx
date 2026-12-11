"use client";

import { useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { api } from "../../../../api";

export default function IdentifierPage() {
  const params = useParams<{ catalogSlug: string; identifier: string }>();
  const router = useRouter();
  useEffect(() => {
    api<{ slug: string }>(`/api/v1/public/catalogs/${params.catalogSlug}/id/${encodeURIComponent(params.identifier)}`)
      .then((product) => router.replace(`/c/${params.catalogSlug}/p/${product.slug}`))
      .catch(() => router.replace(`/c/${params.catalogSlug}`));
  }, [params.catalogSlug, params.identifier, router]);
  return <p style={{ padding: 24 }}>Opening product…</p>;
}
