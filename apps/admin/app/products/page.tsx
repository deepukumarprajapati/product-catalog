"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Shell } from "../shell";
import { api } from "../api";

type Catalog = { id: string; name: string };
type Product = { id: string; name: string; primaryIdentifier?: string; status: string; familyName: string };

export default function ProductsPage() {
  const [catalogs, setCatalogs] = useState<Catalog[]>([]);
  const [catalogId, setCatalogId] = useState("");
  const [items, setItems] = useState<Product[]>([]);
  const [q, setQ] = useState("");

  useEffect(() => {
    api<Catalog[]>("/api/v1/catalogs").then((list) => {
      setCatalogs(list);
      if (list[0]) setCatalogId(list[0].id);
    });
  }, []);

  useEffect(() => {
    if (!catalogId) return;
    api<{ items: Product[] }>(`/api/v1/catalogs/${catalogId}/products?includeDrafts=true&q=${encodeURIComponent(q)}`).then((result) => setItems(result.items));
  }, [catalogId, q]);

  return (
    <Shell>
      <h1>Products</h1>
      <div className="panel row">
        <select value={catalogId} onChange={(event) => setCatalogId(event.target.value)}>
          {catalogs.map((catalog) => <option key={catalog.id} value={catalog.id}>{catalog.name}</option>)}
        </select>
        <input placeholder="Search products" value={q} onChange={(event) => setQ(event.target.value)} />
      </div>
      <div className="panel" style={{ marginTop: 16 }}>
        <table>
          <thead><tr><th>Name</th><th>Identifier</th><th>Family</th><th>Status</th><th /></tr></thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.id}>
                <td>{item.name}</td>
                <td>{item.primaryIdentifier}</td>
                <td>{item.familyName}</td>
                <td>{item.status}</td>
                <td><Link href={`/products/${item.id}`}>Edit</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Shell>
  );
}
