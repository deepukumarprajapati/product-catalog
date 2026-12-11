"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Shell } from "../../shell";
import { api } from "../../api";

type Category = { id: string; name: string; slug: string; count: number; children: Category[] };
type Family = { id: string; name: string; slug: string; kind: string; status: string };

function Tree({ nodes }: { nodes: Category[] }) {
  return (
    <ul>
      {nodes.map((node) => (
        <li key={node.id}>
          {node.name} <span className="muted">({node.count})</span>
          {node.children?.length ? <Tree nodes={node.children} /> : null}
        </li>
      ))}
    </ul>
  );
}

export default function CatalogDetailPage() {
  const params = useParams<{ id: string }>();
  const [categories, setCategories] = useState<Category[]>([]);
  const [families, setFamilies] = useState<Family[]>([]);
  const [name, setName] = useState("");
  const [familyName, setFamilyName] = useState("");
  const [categoryId, setCategoryId] = useState("");

  async function load() {
    setCategories(await api<Category[]>(`/api/v1/catalogs/${params.id}/categories`));
    setFamilies(await api<Family[]>(`/api/v1/catalogs/${params.id}/families`));
  }

  useEffect(() => {
    load().catch(() => undefined);
  }, [params.id]);

  async function addCategory(event: FormEvent) {
    event.preventDefault();
    await api(`/api/v1/catalogs/${params.id}/categories`, { method: "POST", body: JSON.stringify({ name, parentId: categoryId || undefined }) });
    setName("");
    await load();
  }

  async function addFamily(event: FormEvent) {
    event.preventDefault();
    const flat = categories[0]?.id;
    await api(`/api/v1/catalogs/${params.id}/families`, { method: "POST", body: JSON.stringify({ name: familyName, categoryId: categoryId || flat }) });
    setFamilyName("");
    await load();
  }

  return (
    <Shell>
      <h1>Catalog structure</h1>
      <div className="row" style={{ alignItems: "flex-start" }}>
        <div className="panel" style={{ flex: 1 }}>
          <h2>Categories</h2>
          <Tree nodes={categories} />
          <form className="grid" onSubmit={addCategory}>
            <input placeholder="Category name" value={name} onChange={(event) => setName(event.target.value)} />
            <button className="primary" type="submit">Add category</button>
          </form>
        </div>
        <div className="panel" style={{ flex: 1 }}>
          <h2>Families</h2>
          <ul>
            {families.map((family) => (
              <li key={family.id}>
                <Link href={`/families/${family.id}`}>{family.name}</Link> <span className="badge">{family.status}</span>
              </li>
            ))}
          </ul>
          <form className="grid" onSubmit={addFamily}>
            <input placeholder="Family name" value={familyName} onChange={(event) => setFamilyName(event.target.value)} />
            <input placeholder="Category id" value={categoryId} onChange={(event) => setCategoryId(event.target.value)} />
            <button className="primary" type="submit">Add family</button>
          </form>
          <button className="secondary" onClick={() => api(`/api/v1/catalogs/${params.id}/publish`, { method: "POST" })}>Publish catalog</button>
        </div>
      </div>
    </Shell>
  );
}
