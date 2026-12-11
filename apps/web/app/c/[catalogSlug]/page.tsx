"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { CatalogShell } from "../../catalog-shell";
import { api } from "../../api";

type Product = { id: string; name: string; slug: string; primaryIdentifier?: string; familyName: string };

export default function CatalogHomePage() {
  const params = useParams<{ catalogSlug: string }>();
  const [items, setItems] = useState<Product[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    api<{ items: Product[] }>(`/api/v1/public/catalogs/${params.catalogSlug}/products`)
      .then((result) => setItems(result.items))
      .catch((err) => setError(err.message));
  }, [params.catalogSlug]);

  return (
    <CatalogShell catalogSlug={params.catalogSlug}>
      <div className="panel">
        <h1>Catalog</h1>
        {error ? <div className="error-banner">{error}</div> : null}
        <table>
          <thead><tr><th>Product</th><th>Identifier</th><th>Family</th></tr></thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.id}>
                <td><Link href={`/c/${params.catalogSlug}/p/${item.slug}`}>{item.name}</Link></td>
                <td>{item.primaryIdentifier}</td>
                <td>{item.familyName}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </CatalogShell>
  );
}
