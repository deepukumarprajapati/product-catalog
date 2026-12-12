"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { api } from "../../../api";

type Category = { id: string; name: string; slug: string; count: number; children: Category[] };
type Family = { id: string; name: string; slug: string; kind: string; status: string };
type Catalog = { id: string; name: string; slug: string; visibility: string; status: string };

const VISIBILITY_OPTIONS = [
  { value: "public", label: "Public — anyone can use the API without login" },
  { value: "authenticated", label: "Authenticated — login or API token required" },
  { value: "customer_group", label: "Customer group — customers and staff only" },
];

function Tree({ nodes }: { nodes: Category[] }) {
  return (
    <ul>
      {nodes.map((node) => (
        <li key={node.id}>
          {node.name} <span className="muted">({node.count})</span>
          <span className="muted"> · {node.id}</span>
          {node.children?.length ? <Tree nodes={node.children} /> : null}
        </li>
      ))}
    </ul>
  );
}

function flattenCategories(nodes: Category[], prefix = ""): Array<{ id: string; label: string }> {
  return nodes.flatMap((node) => {
    const label = prefix ? `${prefix} / ${node.name}` : node.name;
    return [{ id: node.id, label }, ...flattenCategories(node.children ?? [], label)];
  });
}

export default function CatalogDetailPage() {
  const params = useParams<{ id: string }>();
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [families, setFamilies] = useState<Family[]>([]);
  const [name, setName] = useState("");
  const [parentId, setParentId] = useState("");
  const [familyName, setFamilyName] = useState("");
  const [familyKind, setFamilyKind] = useState("fixed");
  const [categoryId, setCategoryId] = useState("");
  const [message, setMessage] = useState("");

  const options = useMemo(() => flattenCategories(categories), [categories]);

  async function load() {
    setCatalog(await api<Catalog>(`/api/v1/catalogs/${params.id}`));
    const nextCategories = await api<Category[]>(`/api/v1/catalogs/${params.id}/categories`);
    setCategories(nextCategories);
    setFamilies(await api<Family[]>(`/api/v1/catalogs/${params.id}/families`));
    const flat = flattenCategories(nextCategories);
    if (!categoryId && flat[0]) setCategoryId(flat[0].id);
  }

  useEffect(() => {
    load().catch((err) => setMessage(err.message));
  }, [params.id]);

  async function addCategory(event: FormEvent) {
    event.preventDefault();
    setMessage("");
    await api(`/api/v1/catalogs/${params.id}/categories`, {
      method: "POST",
      body: JSON.stringify({ name, parentId: parentId || undefined }),
    });
    setName("");
    await load();
    setMessage(`Category “${name}” created.`);
  }

  async function addFamily(event: FormEvent) {
    event.preventDefault();
    setMessage("");
    const family = await api<Family>(`/api/v1/catalogs/${params.id}/families`, {
      method: "POST",
      body: JSON.stringify({ name: familyName, categoryId, kind: familyKind }),
    });
    setFamilyName("");
    await load();
    setMessage(`Family “${family.name}” created.`);
    window.location.href = `/families/${family.id}`;
  }

  async function changeVisibility(next: string) {
    setMessage("");
    const updated = await api<Catalog>(`/api/v1/catalogs/${params.id}`, {
      method: "PATCH",
      body: JSON.stringify({ visibility: next }),
    });
    setCatalog(updated);
    setMessage(`Catalog access set to ${next}. Published products keep their status; anonymous API access follows this setting.`);
  }

  return (
    <>
      <h1>{catalog?.name ?? "Catalog structure"}</h1>
      {message ? <p className="muted">{message}</p> : null}
      <div className="panel" style={{ marginBottom: 16 }}>
        <h2>API / catalog access</h2>
        <p className="muted" style={{ marginTop: 0 }}>
          Change this anytime — including after products are published. Public catalogs allow anonymous API reads; authenticated catalogs require login or a token.
        </p>
        <select
          value={catalog?.visibility ?? "public"}
          onChange={(event) => changeVisibility(event.target.value).catch((err) => setMessage(err.message))}
          style={{ maxWidth: 420 }}
        >
          {VISIBILITY_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>{option.label}</option>
          ))}
        </select>
      </div>
      <div className="row" style={{ alignItems: "flex-start" }}>
        <div className="panel" style={{ flex: 1 }}>
          <h2>Categories</h2>
          <Tree nodes={categories} />
          <form className="grid" onSubmit={addCategory} style={{ marginTop: 12 }}>
            <input placeholder="Category name" value={name} onChange={(event) => setName(event.target.value)} required />
            <select value={parentId} onChange={(event) => setParentId(event.target.value)}>
              <option value="">Top-level category</option>
              {options.map((item) => (
                <option key={item.id} value={item.id}>{item.label}</option>
              ))}
            </select>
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
          <form className="grid" onSubmit={addFamily} style={{ marginTop: 12 }}>
            <input placeholder="Family name" value={familyName} onChange={(event) => setFamilyName(event.target.value)} required />
            <select value={categoryId} onChange={(event) => setCategoryId(event.target.value)} required>
              {options.map((item) => (
                <option key={item.id} value={item.id}>{item.label}</option>
              ))}
            </select>
            <select value={familyKind} onChange={(event) => setFamilyKind(event.target.value)}>
              <option value="fixed">Fixed product family</option>
              <option value="configurable">Configurable family</option>
            </select>
            <button className="primary" type="submit">Add family</button>
          </form>
          <button className="secondary" style={{ marginTop: 12 }} onClick={() => api(`/api/v1/catalogs/${params.id}/publish`, { method: "POST" }).then(() => setMessage("Catalog published."))}>
            Publish catalog
          </button>
        </div>
      </div>
  </>
  );
}
