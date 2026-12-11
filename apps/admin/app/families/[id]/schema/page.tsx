"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Shell } from "../../../shell";
import { api } from "../../../api";
import { DynamicForm } from "@atlas/ui";

type Field = { key: string; type: string; label: string; configure?: boolean; fields?: Field[]; columns?: Field[] };
type Definition = { title: string; fields: Field[]; [key: string]: unknown };

export default function SchemaDesignerPage() {
  const params = useParams<{ id: string }>();
  const [definition, setDefinition] = useState<Definition | null>(null);
  const [schemaId, setSchemaId] = useState("");
  const [status, setStatus] = useState("");
  const [message, setMessage] = useState("");
  const [preview, setPreview] = useState<Record<string, unknown>>({});

  useEffect(() => {
    api<{ schemas: Array<{ id: string; status: string; definition: Definition }> }>(`/api/v1/families/${params.id}`)
      .then((family) => {
        const current = family.schemas[0];
        setSchemaId(current.id);
        setStatus(current.status);
        setDefinition(current.definition);
      })
      .catch((err) => setMessage(err.message));
  }, [params.id]);

  function updateField(index: number, patch: Partial<Field>) {
    if (!definition) return;
    const fields = definition.fields.map((field, fieldIndex) => (fieldIndex === index ? { ...field, ...patch } : field));
    setDefinition({ ...definition, fields });
  }

  async function save() {
    if (!definition) return;
    if (status !== "draft") {
      const created = await api<{ id: string }>(`/api/v1/families/${params.id}/schemas`, { method: "POST", body: JSON.stringify(definition) });
      setSchemaId(created.id);
      setStatus("draft");
    } else {
      await api(`/api/v1/schemas/${schemaId}`, { method: "PUT", body: JSON.stringify(definition) });
    }
    setMessage("Schema draft saved.");
  }

  if (!definition) return <Shell><p>Loading schema…</p></Shell>;

  return (
    <Shell>
      <h1>Schema designer</h1>
      {message ? <p className="muted">{message}</p> : null}
      <div className="panel">
        {definition.fields.map((field, index) => (
          <div className="row" key={`${field.key}-${index}`} style={{ marginBottom: 8 }}>
            <input value={field.key} onChange={(event) => updateField(index, { key: event.target.value })} />
            <input value={field.label} onChange={(event) => updateField(index, { label: event.target.value })} />
            <select value={field.type} onChange={(event) => updateField(index, { type: event.target.value })}>
              {["text", "textarea", "rich_text", "number", "integer", "boolean", "select", "multi_select", "table", "group", "repeat", "calculated"].map((type) => (
                <option key={type}>{type}</option>
              ))}
            </select>
            <label>
              <input type="checkbox" checked={Boolean(field.configure)} onChange={(event) => updateField(index, { configure: event.target.checked })} /> Configure
            </label>
          </div>
        ))}
        <button
          className="secondary"
          onClick={() => setDefinition({ ...definition, fields: [...definition.fields, { key: `field_${definition.fields.length + 1}`, type: "text", label: "New field" }] })}
        >
          Add field
        </button>
        <div className="row" style={{ marginTop: 12 }}>
          <button className="primary" onClick={() => save().catch((err) => setMessage(err.message))}>Save draft</button>
        </div>
      </div>
      <div className="panel" style={{ marginTop: 16 }}>
        <h2>Preview</h2>
        <DynamicForm fields={definition.fields} values={preview} mode="admin" onChange={setPreview} />
      </div>
    </Shell>
  );
}
