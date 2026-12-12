"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { api } from "../../../api";
import { SchemaBuilder, type SchemaDefinition } from "../../../schema-builder";

type Family = {
  id: string;
  name: string;
  kind: string;
  activeSchemaVersionId?: string;
  schemas: Array<{ id: string; versionNumber: number; status: string; definition: SchemaDefinition }>;
};

const emptySchema: SchemaDefinition = {
  schemaFormat: 1,
  familyKey: "new-family",
  title: "New family",
  sections: [{ key: "main", label: "Details", fields: ["name", "description", "part_number"] }],
  fields: [
    { key: "name", type: "text", label: "Name", required: true, flags: { listable: true, searchable: true } },
    { key: "description", type: "textarea", label: "Description", flags: { searchable: true, comparable: true } },
    { key: "part_number", type: "text", label: "Part number", flags: { listable: true, searchable: true } },
  ],
  rules: [],
  formulas: [],
  identifierSchemes: [
    {
      kind: "commercial_name",
      mode: "template",
      template: "{name}",
      primary: true,
      explodeEnabled: false,
    },
    {
      kind: "part_number",
      mode: "template",
      template: "{part_number}",
      explodeEnabled: false,
    },
  ],
  lookups: {},
  detailLayout: [
    {
      key: "description",
      label: "Product description",
      rows: [
        { label: "Type", path: "name" },
        { label: "Part Number", path: "part_number" },
        { label: "Description", path: "description" },
      ],
    },
  ],
  listColumns: ["name", "part_number"],
};

export default function FamilyPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [family, setFamily] = useState<Family | null>(null);
  const [definition, setDefinition] = useState<SchemaDefinition>(emptySchema);
  const [productName, setProductName] = useState("");
  const [message, setMessage] = useState("");

  async function load() {
    const data = await api<Family>(`/api/v1/families/${params.id}`);
    setFamily(data);
    const current = data.schemas[0];
    if (current?.definition) {
      setDefinition({
        ...emptySchema,
        ...current.definition,
        fields: current.definition.fields ?? [],
      });
    } else {
      setDefinition({
        ...emptySchema,
        familyKey: data.name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
        title: data.name,
      });
    }
  }

  useEffect(() => {
    load().catch((err) => setMessage(err.message));
  }, [params.id]);

  async function save() {
    if (!family) return;
    let schemaId = family.schemas[0]?.id;
    if (!schemaId || family.schemas[0]?.status !== "draft") {
      const created = await api<{ id: string }>(`/api/v1/families/${family.id}/schemas`, {
        method: "POST",
        body: JSON.stringify(definition),
      });
      schemaId = created.id;
    } else {
      await api(`/api/v1/schemas/${schemaId}`, { method: "PUT", body: JSON.stringify(definition) });
    }
    setMessage("Schema draft saved.");
    await load();
    return schemaId;
  }

  return (
    <>
      <h1>{family?.name ?? "Family"}</h1>
      {message ? <p className="muted">{message}</p> : null}
      <div className="row">
        <Link href={`/families/${params.id}/schema`}>Open full schema designer</Link>
        <span className="badge">{family?.kind ?? "family"}</span>
      </div>

      <div className="panel" style={{ marginTop: 16 }}>
        <h2>Create product in this family</h2>
        <form
          className="row"
          onSubmit={async (event) => {
            event.preventDefault();
            try {
              const product = await api<{ id: string }>(`/api/v1/families/${params.id}/products`, {
                method: "POST",
                body: JSON.stringify({ name: productName }),
              });
              router.push(`/products/${product.id}`);
            } catch (err) {
              setMessage(err instanceof Error ? err.message : "Create product failed.");
            }
          }}
        >
          <input placeholder="Product name" value={productName} onChange={(event) => setProductName(event.target.value)} required />
          <button className="primary" type="submit">Create product</button>
        </form>
      </div>

      <div className="panel" style={{ marginTop: 16 }}>
        <h2>Schema versions</h2>
        <ul>
          {family?.schemas.map((schema) => (
            <li key={schema.id}>Version {schema.versionNumber} · {schema.status}</li>
          ))}
          {!family?.schemas.length ? <li className="muted">No versions yet — save a draft to create one.</li> : null}
        </ul>

        <SchemaBuilder definition={definition} onChange={setDefinition} showAdvancedJson />

        <div className="row" style={{ marginTop: 16 }}>
          <button className="secondary" onClick={() => save().catch((err) => setMessage(err.message))}>Save draft</button>
          <button
            className="primary"
            onClick={async () => {
              try {
                const schemaId = await save();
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
  </>
  );
}
