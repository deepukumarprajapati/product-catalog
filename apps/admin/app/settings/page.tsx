"use client";

import { useEffect, useState } from "react";
import { Shell } from "../shell";
import { api } from "../api";

export default function SettingsPage() {
  const [tenant, setTenant] = useState<{ name: string; slug: string } | null>(null);
  const [message, setMessage] = useState("");
  useEffect(() => {
    api<{ name: string; slug: string }>("/api/v1/tenant").then(setTenant).catch((err) => setMessage(err.message));
  }, []);
  return (
    <Shell>
      <h1>Settings</h1>
      {message ? <div className="error-banner">{message}</div> : null}
      <div className="panel">
        <label className="field">
          <span className="field-label">Tenant name</span>
          <input value={tenant?.name ?? ""} onChange={(event) => setTenant((current) => current ? { ...current, name: event.target.value } : current)} />
        </label>
        <p className="muted">Workspace slug: {tenant?.slug}</p>
        <button
          className="primary"
          onClick={async () => {
            await api("/api/v1/tenant", { method: "PATCH", body: JSON.stringify({ name: tenant?.name }) });
            setMessage("Settings saved.");
          }}
        >
          Save
        </button>
      </div>
    </Shell>
  );
}
