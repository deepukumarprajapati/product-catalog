"use client";

import { useEffect, useState } from "react";
import { Shell } from "../shell";
import { api } from "../api";

export default function DashboardPage() {
  const [data, setData] = useState<{ drafts: number; published: number; review: number; products: number } | null>(null);
  useEffect(() => {
    api<typeof data>("/api/v1/dashboard").then(setData).catch(() => undefined);
  }, []);
  return (
    <Shell>
      <h1>Dashboard</h1>
      <div className="row">
        {[
          ["Products", data?.products],
          ["Published", data?.published],
          ["Drafts", data?.drafts],
          ["In review", data?.review],
        ].map(([label, value]) => (
          <div className="panel" key={String(label)} style={{ minWidth: 160 }}>
            <div className="muted">{label}</div>
            <div style={{ fontSize: 28, fontWeight: 700 }}>{value ?? "—"}</div>
          </div>
        ))}
      </div>
    </Shell>
  );
}
