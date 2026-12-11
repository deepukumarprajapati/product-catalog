"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { CatalogShell } from "../../../catalog-shell";
import { api } from "../../../api";

type Product = { id: string; name: string; slug: string; primaryIdentifier?: string };

export default function CategoryPage() {
  const params = useParams<{ catalogSlug: string; categorySlug: string }>();
  const [items, setItems] = useState<Product[]>([]);

  useEffect(() => {
    if (params.categorySlug === "search" || params.categorySlug === "compare") return;
    api<{ items: Product[] }>(`/api/v1/public/catalogs/${params.catalogSlug}/products?categorySlug=${params.categorySlug}`)
      .then((result) => setItems(result.items))
      .catch(() => setItems([]));
  }, [params.catalogSlug, params.categorySlug]);

  return (
    <CatalogShell catalogSlug={params.catalogSlug}>
      <div className="panel">
        <h1>{params.categorySlug.replaceAll("-", " ")}</h1>
        {items.length === 0 ? <p className="muted">No published products are in this category.</p> : null}
        <table>
          <thead><tr><th>Product</th><th>Identifier</th></tr></thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.id}>
                <td><Link href={`/c/${params.catalogSlug}/p/${item.slug}`}>{item.name}</Link></td>
                <td>{item.primaryIdentifier}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </CatalogShell>
  );
}
