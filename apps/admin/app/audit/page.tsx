"use client";

import { useEffect, useState } from "react";
import { Shell } from "../shell";
import { api } from "../api";

type Event = { id: string; action: string; entityType: string; actorType: string; createdAt: string };

export default function AuditPage() {
  const [items, setItems] = useState<Event[]>([]);
  const [error, setError] = useState("");
  useEffect(() => {
    api<Event[]>("/api/v1/audit").then(setItems).catch((err) => setError(err.message));
  }, []);
  return (
    <Shell>
      <h1>Audit</h1>
      {error ? <div className="error-banner">{error}</div> : null}
      <div className="panel">
        <table>
          <thead><tr><th>Time</th><th>Action</th><th>Entity</th><th>Actor</th></tr></thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.id}>
                <td>{new Date(item.createdAt).toLocaleString()}</td>
                <td>{item.action}</td>
                <td>{item.entityType}</td>
                <td>{item.actorType}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Shell>
  );
}
