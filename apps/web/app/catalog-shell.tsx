"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { Button, Input, Space } from "antd";
import {
  ApartmentOutlined,
  LoginOutlined,
  LogoutOutlined,
  SearchOutlined,
  SwapOutlined,
  UserOutlined,
} from "@ant-design/icons";
import { api } from "./api";

type Category = { id: string; name: string; slug: string; count: number; children: Category[] };

type ShellCache = {
  catalogName: string;
  categories: Category[];
};

const shellCache = new Map<string, ShellCache>();

const ActiveCategoryContext = createContext<(id: string | null) => void>(() => {});

export function useActiveCategory(categoryId?: string | null) {
  const setActiveCategoryId = useContext(ActiveCategoryContext);
  useEffect(() => {
    setActiveCategoryId(categoryId ?? null);
    return () => setActiveCategoryId(null);
  }, [categoryId, setActiveCategoryId]);
}

function Tree({
  nodes,
  catalogSlug,
  pathname,
  activeCategoryId,
}: {
  nodes: Category[];
  catalogSlug: string;
  pathname: string;
  activeCategoryId: string | null;
}) {
  return (
    <div>
      {nodes.map((node) => {
        const href = `/c/${catalogSlug}/${node.slug}`;
        const active = pathname === href || (activeCategoryId !== null && node.id === activeCategoryId);
        return (
          <div key={node.id}>
            <Link href={href} className={active ? "active" : undefined} aria-current={active ? "page" : undefined}>
              <span>{node.name}</span>
              <span className="count">{node.count}</span>
            </Link>
            {node.children?.length ? (
              <div className="children">
                <Tree nodes={node.children} catalogSlug={catalogSlug} pathname={pathname} activeCategoryId={activeCategoryId} />
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

export function CatalogShell({ catalogSlug, children }: { catalogSlug: string; children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const cached = shellCache.get(catalogSlug);
  const [categories, setCategories] = useState<Category[]>(() => cached?.categories ?? []);
  const [activeCategoryId, setActiveCategoryId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [catalogName, setCatalogName] = useState(() => cached?.catalogName ?? "Product Catalog");
  const [account, setAccount] = useState("");

  useEffect(() => {
    let cancelled = false;

    const hydrate = async () => {
      try {
        const [catalog, cats] = await Promise.all([
          api<{ name: string }>(`/api/v1/public/catalogs/${catalogSlug}`),
          api<Category[]>(`/api/v1/public/catalogs/${catalogSlug}/categories`),
        ]);
        if (cancelled) return;
        setCatalogName(catalog.name);
        setCategories(cats);
        shellCache.set(catalogSlug, { catalogName: catalog.name, categories: cats });
      } catch {
        // Keep any cached shell chrome if the request fails.
      }

      if (!sessionStorage.getItem("atlas_access")) {
        if (!cancelled) setAccount("");
        return;
      }

      if (!cancelled) setAccount(sessionStorage.getItem("atlas_user") ?? "");
      try {
        const me = await api<{ displayName?: string; email?: string }>("/api/v1/auth/me");
        if (cancelled) return;
        const name = me.displayName || me.email || "Signed in";
        sessionStorage.setItem("atlas_user", name);
        setAccount(name);
      } catch {
        sessionStorage.removeItem("atlas_access");
        sessionStorage.removeItem("atlas_user");
        if (!cancelled) setAccount("");
      }
    };

    void hydrate();
    return () => {
      cancelled = true;
    };
  }, [catalogSlug]);

  return (
    <div>
      <header className="topbar">
        <Link className="brand-link" href={`/c/${catalogSlug}`}>{catalogName}</Link>
        <form
          className="search-form"
          onSubmit={(event) => {
            event.preventDefault();
            router.push(`/c/${catalogSlug}/search?q=${encodeURIComponent(query)}`);
          }}
        >
          <Input
            allowClear
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search products, IDs, families…"
            prefix={<SearchOutlined />}
            aria-label="Search products"
          />
          <Button htmlType="submit" icon={<SearchOutlined />}>Search</Button>
        </form>
        <div className="nav-actions">
          <Link href={`/c/${catalogSlug}/compare`}>
            <Space size={6}><SwapOutlined /><span>Compare</span></Space>
          </Link>
          {account ? (
            <>
              <span className="account-chip"><UserOutlined /> {account}</span>
              <Button
                icon={<LogoutOutlined />}
                onClick={async () => {
                  await api("/api/v1/auth/logout", { method: "POST" }).catch(() => undefined);
                  sessionStorage.removeItem("atlas_access");
                  sessionStorage.removeItem("atlas_user");
                  setAccount("");
                  router.push(`/c/${catalogSlug}`);
                }}
              >
                Sign out
              </Button>
            </>
          ) : (
            <Link href={`/login?next=${encodeURIComponent(`/c/${catalogSlug}`)}`}>
              <Button type="primary" ghost icon={<LoginOutlined />}>Sign in</Button>
            </Link>
          )}
        </div>
      </header>
      <div className="layout">
        <aside className="panel tree tree-panel">
          <h2><ApartmentOutlined /> Browse</h2>
          <Tree nodes={categories} catalogSlug={catalogSlug} pathname={pathname} activeCategoryId={activeCategoryId} />
        </aside>
        <ActiveCategoryContext.Provider value={setActiveCategoryId}>
          <main>{children}</main>
        </ActiveCategoryContext.Provider>
      </div>
    </div>
  );
}
