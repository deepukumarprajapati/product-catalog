"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { api } from "./api";

type Category = { id: string; name: string; slug: string; count: number; children: Category[] };

function Tree({ nodes, catalogSlug }: { nodes: Category[]; catalogSlug: string }) {
  return (
    <div>
      {nodes.map((node) => (
        <div key={node.id}>
          <Link href={`/c/${catalogSlug}/${node.slug}`}>
            <span>{node.name}</span>
            <span className="count">({node.count})</span>
          </Link>
          {node.children?.length ? <div className="children"><Tree nodes={node.children} catalogSlug={catalogSlug} /></div> : null}
        </div>
      ))}
    </div>
  );
}

export function CatalogShell({ catalogSlug, children }: { catalogSlug: string; children: ReactNode }) {
  const [categories, setCategories] = useState<Category[]>([]);
  const [query, setQuery] = useState("");
  const [catalogName, setCatalogName] = useState("Product Catalog");

  useEffect(() => {
    api<{ name: string }>(`/api/v1/public/catalogs/${catalogSlug}`).then((catalog) => setCatalogName(catalog.name)).catch(() => undefined);
    api<Category[]>(`/api/v1/public/catalogs/${catalogSlug}/categories`).then(setCategories).catch(() => undefined);
  }, [catalogSlug]);

  return (
    <div>
      <header className="topbar">
        <Link href={`/c/${catalogSlug}`}>{catalogName}</Link>
        <form
          className="row"
          onSubmit={(event) => {
            event.preventDefault();
            window.location.href = `/c/${catalogSlug}/search?q=${encodeURIComponent(query)}`;
          }}
        >
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search products" />
          <button className="secondary" type="submit">Search</button>
        </form>
        <Link href={`/c/${catalogSlug}/compare`}>Compare</Link>
        <Link href="/login">Sign in</Link>
      </header>
      <div className="layout">
        <aside className="panel tree">
          <strong>Categories</strong>
          <Tree nodes={categories} catalogSlug={catalogSlug} />
        </aside>
        <main>{children}</main>
      </div>
    </div>
  );
}
