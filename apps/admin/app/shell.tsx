"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { api } from "./api";

const links = [
  ["/dashboard", "Dashboard"],
  ["/catalogs", "Catalogs"],
  ["/products", "Products"],
  ["/media", "Media"],
  ["/users", "Users"],
  ["/tokens", "Tokens"],
  ["/audit", "Audit"],
  ["/settings", "Settings"],
];

export function Shell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [name, setName] = useState("");

  useEffect(() => {
    api<{ displayName?: string }>("/api/v1/auth/me")
      .then((me) => {
        setName(me.displayName ?? "");
        setReady(true);
      })
      .catch(() => router.replace("/login"));
  }, [router]);

  if (!ready) return <div className="content">Loading workspace…</div>;

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">Atlas Catalog</div>
        <div className="muted" style={{ color: "#b7c9d4", marginBottom: 12 }}>{name}</div>
        {links.map(([href, label]) => (
          <Link key={href} href={href} className={pathname.startsWith(href) ? "active" : ""}>
            {label}
          </Link>
        ))}
        <button
          className="secondary"
          style={{ marginTop: 16 }}
          onClick={async () => {
            await api("/api/v1/auth/logout", { method: "POST" });
            sessionStorage.removeItem("atlas_access");
            router.replace("/login");
          }}
        >
          Sign out
        </button>
      </aside>
      <main className="content">{children}</main>
    </div>
  );
}
