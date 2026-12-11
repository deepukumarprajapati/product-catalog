"use client";

import { useEffect, useState } from "react";
import { Shell } from "../shell";
import { api } from "../api";

type Media = { id: string; filename: string; mimeType: string; byteSize: number; visibility: string };

export default function MediaPage() {
  const [items, setItems] = useState<Media[]>([]);
  const [message, setMessage] = useState("");

  async function load() {
    setItems(await api<Media[]>("/api/v1/media"));
  }

  useEffect(() => {
    load().catch((err) => setMessage(err.message));
  }, []);

  return (
    <Shell>
      <h1>Media library</h1>
      {message ? <div className="error-banner">{message}</div> : null}
      <div className="panel">
        <input
          type="file"
          onChange={async (event) => {
            const file = event.target.files?.[0];
            if (!file) return;
            const body = new FormData();
            body.append("file", file);
            try {
              await api("/api/v1/media", { method: "POST", body });
              await load();
            } catch (err) {
              setMessage(err instanceof Error ? err.message : "Upload failed.");
            }
          }}
        />
      </div>
      <div className="panel" style={{ marginTop: 16 }}>
        <table>
          <thead><tr><th>File</th><th>Type</th><th>Size</th><th>Visibility</th></tr></thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.id}>
                <td><a href={`/api/v1/media/${item.id}`}>{item.filename}</a></td>
                <td>{item.mimeType}</td>
                <td>{item.byteSize}</td>
                <td>{item.visibility}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Shell>
  );
}
