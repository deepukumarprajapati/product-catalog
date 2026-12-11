"use client";

import { FormEvent, useEffect, useState } from "react";
import { Shell } from "../shell";
import { api } from "../api";

type User = { id: string; email: string; displayName: string; status: string; memberships: Array<{ roles: string[] }> };

export default function UsersPage() {
  const [items, setItems] = useState<User[]>([]);
  const [email, setEmail] = useState("");
  const [invite, setInvite] = useState("");
  const [error, setError] = useState("");

  async function load() {
    setItems(await api<User[]>("/api/v1/users"));
  }

  useEffect(() => {
    load().catch((err) => setError(err.message));
  }, []);

  async function onInvite(event: FormEvent) {
    event.preventDefault();
    const result = await api<{ token: string }>("/api/v1/users/invites", { method: "POST", body: JSON.stringify({ email, roles: ["product_editor"] }) });
    setInvite(result.token);
    setEmail("");
  }

  return (
    <Shell>
      <h1>Users</h1>
      {error ? <div className="error-banner">{error}</div> : null}
      <form className="panel row" onSubmit={onInvite}>
        <input placeholder="Invite email" value={email} onChange={(event) => setEmail(event.target.value)} />
        <button className="primary" type="submit">Invite editor</button>
      </form>
      {invite ? <p className="muted">Invite token: {invite}</p> : null}
      <div className="panel" style={{ marginTop: 16 }}>
        <table>
          <thead><tr><th>Name</th><th>Email</th><th>Status</th><th>Roles</th></tr></thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.id}>
                <td>{item.displayName}</td>
                <td>{item.email}</td>
                <td>{item.status}</td>
                <td>{item.memberships?.[0]?.roles?.join(", ")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Shell>
  );
}
