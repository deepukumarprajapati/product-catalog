"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { api } from "../../../api";

type Product = { id: string; name: string; slug: string; primaryIdentifier?: string; familyName?: string };

export default function CategoryPage() {
  const params = useParams<{ catalogSlug: string; categorySlug: string }>();
  const [items, setItems] = useState<Product[]>([]);
  const title = params.categorySlug.replaceAll("-", " ");

  useEffect(() => {
    if (params.categorySlug === "search" || params.categorySlug === "compare") return;
    api<{ items: Product[] }>(`/api/v1/public/catalogs/${params.catalogSlug}/products?categorySlug=${params.categorySlug}`)
      .then((result) => setItems(result.items))
      .catch(() => setItems([]));
  }, [params.catalogSlug, params.categorySlug]);

  return (
    <>
      <div className="section-head" style={{ marginTop: 0 }}>
        <div>
          <h1 style={{ margin: 0, textTransform: "capitalize" }}>{title}</h1>
          <p>Published products in this category.</p>
        </div>
        <span className="badge">{items.length}</span>
      </div>

      {items.length === 0 ? (
        <div className="panel"><p className="muted">No published products are in this category.</p></div>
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
              <span className="muted">Open product →</span>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
