"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Shell } from "../../shell";
import { api } from "../../api";

type Family = {
  id: string;
  name: string;
  activeSchemaVersionId?: string;
  schemas: Array<{ id: string; versionNumber: number; status: string; definition: unknown }>;
};

export default function FamilyPage() {
  const params = useParams<{ id: string }>();
  const [family, setFamily] = useState<Family | null>(null);
  const [json, setJson] = useState("");
  const [message, setMessage] = useState("");

  async function load() {
    const data = await api<Family>(`/api/v1/families/${params.id}`);
    setFamily(data);
    const current = data.schemas[0];
    if (current) setJson(JSON.stringify(current.definition, null, 2));
  }

  useEffect(() => {
    load().catch((err) => setMessage(err.message));
  }, [params.id]);

  async function save() {
    if (!family?.schemas[0]) return;
    const definition = JSON.parse(json);
    let schemaId = family.schemas[0].id;
    if (family.schemas[0].status !== "draft") {
      const created = await api<{ id: string }>(`/api/v1/families/${family.id}/schemas`, { method: "POST", body: JSON.stringify(definition) });
      schemaId = created.id;
    } else {
      await api(`/api/v1/schemas/${schemaId}`, { method: "PUT", body: JSON.stringify(definition) });
    }
    setMessage("Schema draft saved.");
    await load();
    return schemaId;
  }

  return (
    <Shell>
      <h1>{family?.name ?? "Family"}</h1>
      {message ? <p className="muted">{message}</p> : null}
      <div className="row">
        <Link href={`/families/${params.id}/schema`}>Open schema designer</Link>
      </div>
      <div className="panel">
        <h2>Schema versions</h2>
        <ul>
          {family?.schemas.map((schema) => (
            <li key={schema.id}>Version {schema.versionNumber} · {schema.status}</li>
          ))}
        </ul>
        <textarea style={{ minHeight: 320, fontFamily: "Consolas, monospace" }} value={json} onChange={(event) => setJson(event.target.value)} />
        <div className="row" style={{ marginTop: 12 }}>
          <button className="secondary" onClick={() => save().catch((err) => setMessage(err.message))}>Save draft</button>
          <button
            className="primary"
            onClick={async () => {
              try {
                const schemaId = (await save()) ?? family?.schemas[0]?.id;
                if (schemaId) await api(`/api/v1/schemas/${schemaId}/publish`, { method: "POST" });
                setMessage("Schema published.");
                await load();
              } catch (err) {
                setMessage(err instanceof Error ? err.message : "Publish failed.");
              }
            }}
          >
            Publish schema
          </button>
        </div>
      </div>
    </Shell>
  );
}
