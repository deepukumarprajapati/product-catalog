"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { api } from "../../../../api";
import { DynamicForm } from "@atlas/ui";
import { SchemaBuilder, type SchemaDefinition } from "../../../../schema-builder";

export default function SchemaDesignerPage() {
  const params = useParams<{ id: string }>();
  const [definition, setDefinition] = useState<SchemaDefinition | null>(null);
  const [schemaId, setSchemaId] = useState("");
  const [status, setStatus] = useState("");
  const [message, setMessage] = useState("");
  const [preview, setPreview] = useState<Record<string, unknown>>({});

  useEffect(() => {
    api<{ name: string; schemas: Array<{ id: string; status: string; definition: SchemaDefinition }> }>(`/api/v1/families/${params.id}`)
      .then((family) => {
        const current = family.schemas[0];
        if (current) {
          setSchemaId(current.id);
          setStatus(current.status);
          setDefinition({
            schemaFormat: 1,
            title: family.name,
            familyKey: family.name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
            ...current.definition,
            fields: current.definition.fields ?? [],
          });
        } else {
          setDefinition({
            schemaFormat: 1,
            title: family.name,
            familyKey: family.name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
            sections: [{ key: "main", label: "Details", fields: [] }],
            fields: [],
            rules: [],
            formulas: [],
            identifierSchemes: [],
            lookups: {},
            detailLayout: [],
            listColumns: [],
          });
        }
      })
      .catch((err) => setMessage(err.message));
  }, [params.id]);

  async function save() {
    if (!definition) return "";
    let nextId = schemaId;
    if (!nextId || status !== "draft") {
      const created = await api<{ id: string }>(`/api/v1/families/${params.id}/schemas`, {
        method: "POST",
        body: JSON.stringify(definition),
      });
      nextId = created.id;
      setSchemaId(created.id);
      setStatus("draft");
    } else {
      await api(`/api/v1/schemas/${nextId}`, { method: "PUT", body: JSON.stringify(definition) });
    }
    setMessage("Schema draft saved.");
    return nextId;
  }

  async function publish() {
    const nextId = await save();
    if (!nextId) return;
    await api(`/api/v1/schemas/${nextId}/publish`, { method: "POST" });
    setStatus("published");
    setMessage("Schema published.");
  }

  if (!definition) return (<p>Loading schema…</p>);

  return (
    <>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <h1>Schema designer</h1>
        <Link href={`/families/${params.id}`}>Back to family</Link>
      </div>
      {message ? <p className="muted">{message}</p> : null}
      <p className="muted">Status: {status || "new draft"}</p>

      <SchemaBuilder definition={definition} onChange={setDefinition} showAdvancedJson />

      <div className="row" style={{ marginTop: 16 }}>
        <button className="secondary" onClick={() => save().catch((err) => setMessage(err.message))}>Save draft</button>
        <button
          className="primary"
          onClick={() =>
            publish().catch((err) => setMessage(err instanceof Error ? err.message : "Publish failed."))
          }
        >
          Publish schema
        </button>
      </div>

      <div className="panel" style={{ marginTop: 16 }}>
        <h2>Preview</h2>
        <DynamicForm fields={definition.fields} values={preview} mode="admin" onChange={setPreview} />
      </div>
  </>
  );
}
