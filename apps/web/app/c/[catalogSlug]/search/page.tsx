"use client";

import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { api } from "../../../api";

function SearchResults() {
  const params = useParams<{ catalogSlug: string }>();
  const search = useSearchParams();
  const q = search.get("q") ?? "";
  const [items, setItems] = useState<Array<{ id: string; name: string; slug: string; primaryIdentifier?: string; familyName?: string }>>([]);

  useEffect(() => {
    api<{ items: Array<{ id: string; name: string; slug: string; primaryIdentifier?: string; familyName?: string }> }>(
      `/api/v1/public/catalogs/${params.catalogSlug}/products?q=${encodeURIComponent(q)}`,
    ).then((result) => setItems(result.items)).catch(() => setItems([]));
  }, [params.catalogSlug, q]);

  return (
    <>
      <div className="section-head" style={{ marginTop: 0 }}>
        <div>
          <h1 style={{ margin: 0 }}>Search</h1>
          <p>{items.length} products match “{q || "all"}”.</p>
        </div>
      </div>
      {items.length === 0 ? (
        <div className="panel"><p className="muted">No products matched that search.</p></div>
      ) : (
        <div className="product-grid">
          {items.map((item, index) => (
            <Link
              key={item.id}
              href={`/c/${params.catalogSlug}/p/${item.slug}`}
              className="product-card"
            >
              <span className="family">{item.familyName || "Product"}</span>
              <h3>{item.name}</h3>
              <div className="id-line">{item.primaryIdentifier || "View details"}</div>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}

export default function SearchPage() {
  return (
    <Suspense fallback={<p style={{ padding: 24 }}>Searching…</p>}>
      <SearchResults />
    </Suspense>
  );
}
