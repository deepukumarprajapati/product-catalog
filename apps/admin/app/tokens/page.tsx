"use client";

import { FormEvent, useEffect, useState } from "react";
import { Shell } from "../shell";
import { api } from "../api";

type Token = { id: string; name: string; tokenPrefix: string; scopes: string[]; visibility: string; revokedAt?: string | null };

export default function TokensPage() {
  const [items, setItems] = useState<Token[]>([]);
  const [name, setName] = useState("Catalog reader");
  const [secret, setSecret] = useState("");
  const [error, setError] = useState("");

  async function load() {
    setItems(await api<Token[]>("/api/v1/tokens"));
  }

  useEffect(() => {
    load().catch((err) => setError(err.message));
  }, []);

  async function create(event: FormEvent) {
    event.preventDefault();
    const result = await api<{ token: string }>("/api/v1/tokens", {
      method: "POST",
      body: JSON.stringify({ name, scopes: ["catalog.read_published", "configuration.evaluate", "media.read"], visibility: "public" }),
    });
    setSecret(result.token);
    await load();
  }

  return (
    <Shell>
      <h1>Access tokens</h1>
      {error ? <div className="error-banner">{error}</div> : null}
      <form className="panel row" onSubmit={create}>
        <input value={name} onChange={(event) => setName(event.target.value)} />
        <button className="primary" type="submit">Create read token</button>
      </form>
      {secret ? <div className="panel" style={{ marginTop: 12 }}>Copy this token now. It will not be shown again.<br /><code>{secret}</code></div> : null}
      <div className="panel" style={{ marginTop: 16 }}>
        <table>
          <thead><tr><th>Name</th><th>Prefix</th><th>Scopes</th><th>Status</th><th /></tr></thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.id}>
                <td>{item.name}</td>
                <td>{item.tokenPrefix}</td>
                <td>{item.scopes.join(", ")}</td>
                <td>{item.revokedAt ? "Revoked" : "Active"}</td>
                <td>
                  {!item.revokedAt ? (
                    <button className="linkish" onClick={async () => { await api(`/api/v1/tokens/${item.id}/revoke`, { method: "POST" }); await load(); }}>
                      Revoke
                    </button>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Shell>
  );
}
