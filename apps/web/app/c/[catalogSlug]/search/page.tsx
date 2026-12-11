"use client";

import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { CatalogShell } from "../../../catalog-shell";
import { api } from "../../../api";

function SearchResults() {
  const params = useParams<{ catalogSlug: string }>();
  const search = useSearchParams();
  const q = search.get("q") ?? "";
  const [items, setItems] = useState<Array<{ id: string; name: string; slug: string; primaryIdentifier?: string }>>([]);

  useEffect(() => {
    api<{ items: Array<{ id: string; name: string; slug: string; primaryIdentifier?: string }> }>(
      `/api/v1/public/catalogs/${params.catalogSlug}/products?q=${encodeURIComponent(q)}`,
    ).then((result) => setItems(result.items)).catch(() => setItems([]));
  }, [params.catalogSlug, q]);

  return (
    <CatalogShell catalogSlug={params.catalogSlug}>
      <div className="panel">
        <h1>Search results</h1>
        <p className="muted">{items.length} products match “{q}”.</p>
        <ul>
          {items.map((item) => (
            <li key={item.id}>
              <Link href={`/c/${params.catalogSlug}/p/${item.slug}`}>{item.name}</Link> · {item.primaryIdentifier}
            </li>
          ))}
        </ul>
      </div>
    </CatalogShell>
  );
}

export default function SearchPage() {
  return (
    <Suspense fallback={<p style={{ padding: 24 }}>Searching…</p>}>
      <SearchResults />
    </Suspense>
  );
}
