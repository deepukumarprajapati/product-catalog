"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { api } from "../../api";

type Product = { id: string; name: string; slug: string; primaryIdentifier?: string; familyName: string };
type Catalog = { name: string; description?: string };

export default function CatalogHomePage() {
  const params = useParams<{ catalogSlug: string }>();
  const [items, setItems] = useState<Product[]>([]);
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<Catalog>(`/api/v1/public/catalogs/${params.catalogSlug}`)
      .then(setCatalog)
      .catch(() => undefined);
    api<{ items: Product[] }>(`/api/v1/public/catalogs/${params.catalogSlug}/products`)
      .then((result) => setItems(result.items))
      .catch((err) => setError(err.message));
  }, [params.catalogSlug]);

  const brand = catalog?.name ?? "Product Catalog";

  return (
    <>
      <section className="catalog-hero">
        <p className="brand-mark">{brand}</p>
        <p className="lede">
          Configure industrial products, read live identifiers, and open published details without a sales call.
        </p>
        <div className="hero-actions">
          <a className="primary" href="#published-products">Browse products</a>
          <Link className="ghost secondary" href={`/c/${params.catalogSlug}/search`}>Search catalog</Link>
        </div>
      </section>

      <div className="section-head" id="published-products">
        <div>
          <h2>Published products</h2>
          <p>Open any item for configuration, details, downloads, and accessories.</p>
        </div>
        <span className="badge">{items.length} live</span>
      </div>

      {error ? <div className="error-banner">{error}</div> : null}

      {items.length === 0 && !error ? (
        <div className="panel"><p className="muted">No published products are available yet.</p></div>
      ) : (
        <div className="product-grid">
          {items.map((item, index) => (
            <Link
              key={item.id}
              href={`/c/${params.catalogSlug}/p/${item.slug}`}
              className="product-card"
            >
              <span className="family">{item.familyName}</span>
              <h3>{item.name}</h3>
              <div className="id-line">{item.primaryIdentifier || "View details"}</div>
              <span className="muted">Open product →</span>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
