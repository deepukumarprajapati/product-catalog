"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { Shell } from "../shell";
import { api } from "../api";

type Catalog = { id: string; name: string; slug: string; status: string; visibility: string };

export default function CatalogsPage() {
  const [items, setItems] = useState<Catalog[]>([]);
  const [name, setName] = useState("");
  const [error, setError] = useState("");

  async function load() {
    setItems(await api<Catalog[]>("/api/v1/catalogs"));
  }

  useEffect(() => {
    load().catch((err) => setError(err.message));
  }, []);

  async function create(event: FormEvent) {
    event.preventDefault();
    await api("/api/v1/catalogs", { method: "POST", body: JSON.stringify({ name }) });
    setName("");
    await load();
  }

  return (
    <Shell>
      <h1>Catalogs</h1>
      {error ? <div className="error-banner">{error}</div> : null}
      <form className="panel row" onSubmit={create}>
        <input placeholder="Catalog name" value={name} onChange={(event) => setName(event.target.value)} />
        <button className="primary" type="submit">Create catalog</button>
      </form>
      <div className="panel" style={{ marginTop: 16 }}>
        <table>
          <thead>
            <tr><th>Name</th><th>Slug</th><th>Status</th><th>Visibility</th><th /></tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.id}>
                <td>{item.name}</td>
                <td>{item.slug}</td>
                <td>{item.status}</td>
                <td>{item.visibility}</td>
                <td><Link href={`/catalogs/${item.id}`}>Open</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Shell>
  );
}
