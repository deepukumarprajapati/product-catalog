"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { CatalogShell } from "../../../catalog-shell";
import { api } from "../../../api";

export default function ComparePage() {
  const params = useParams<{ catalogSlug: string }>();
  const [matrix, setMatrix] = useState<{ products: Array<{ id: string; name: string; identifier?: string }>; rows: Array<{ label: string; values: string[] }> } | null>(null);
  const [message, setMessage] = useState("");

  useEffect(() => {
    const ids = JSON.parse(localStorage.getItem("atlas_compare") ?? "[]") as string[];
    if (!ids.length) {
      setMessage("Add products to compare from a product page.");
      return;
    }
    api<{ id: string }>(`/api/v1/public/catalogs/${params.catalogSlug}`)
      .then((catalog) => api<typeof matrix>(`/api/v1/catalogs/${catalog.id}/compare`, { method: "POST", body: JSON.stringify({ ids }) }))
      .then(setMatrix)
      .catch((err) => setMessage(err.message));
  }, [params.catalogSlug]);

  return (
    <CatalogShell catalogSlug={params.catalogSlug}>
      <div className="panel">
        <h1>Compare</h1>
        {message ? <p className="muted">{message}</p> : null}
        {matrix ? (
          <table>
            <thead>
              <tr>
                <th>Detail</th>
                {matrix.products.map((product) => <th key={product.id}>{product.identifier ?? product.name}</th>)}
              </tr>
            </thead>
            <tbody>
              {matrix.rows.map((row) => (
                <tr key={row.label}>
                  <td>{row.label}</td>
                  {row.values.map((value, index) => <td key={index}>{value}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        ) : null}
      </div>
    </CatalogShell>
  );
}
