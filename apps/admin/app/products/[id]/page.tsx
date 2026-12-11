"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { DynamicForm, DetailView, type EvaluationView, type FormField } from "@atlas/ui";
import { Shell } from "../../shell";
import { api } from "../../api";

type ProductDetail = {
  id: string;
  name: string;
  status: string;
  primaryIdentifier?: string;
  completion: string;
  schema: { fields: FormField[] };
  evaluation: EvaluationView;
};

export default function ProductEditorPage() {
  const params = useParams<{ id: string }>();
  const [product, setProduct] = useState<ProductDetail | null>(null);
  const [values, setValues] = useState<Record<string, unknown>>({});
  const [evaluation, setEvaluation] = useState<EvaluationView>();
  const [message, setMessage] = useState("");
  const [preview, setPreview] = useState(false);

  async function load() {
    const data = await api<ProductDetail>(`/api/v1/products/${params.id}/draft`);
    setProduct(data);
    setValues(data.evaluation.values ?? {});
    setEvaluation(data.evaluation);
  }

  useEffect(() => {
    load().catch((err) => setMessage(err.message));
  }, [params.id]);

  async function onChange(next: Record<string, unknown>) {
    setValues(next);
    const result = await api<EvaluationView>(`/api/v1/products/${params.id}/evaluate`, {
      method: "POST",
      body: JSON.stringify({ values: next, audience: "internal" }),
    });
    setEvaluation(result);
  }

  if (!product) return <Shell><p>{message || "Loading product…"}</p></Shell>;

  return (
    <Shell>
      <h1>{product.name}</h1>
      <div className="row">
        <span className="badge">{product.status}</span>
        <strong>{evaluation?.identifiers?.commercial_name?.value ?? product.primaryIdentifier}</strong>
        <span className="muted">{evaluation?.completion ?? product.completion}</span>
      </div>
      {message ? <div className="error-banner">{message}</div> : null}
      <div className="panel" style={{ marginTop: 16 }}>
        {preview ? <DetailView evaluation={evaluation} /> : (
          <DynamicForm fields={product.schema.fields} values={values} evaluation={evaluation} mode="admin" onChange={onChange} />
        )}
      </div>
      <div className="row" style={{ marginTop: 16 }}>
        <button className="secondary" onClick={() => setPreview((value) => !value)}>{preview ? "Edit" : "Preview details"}</button>
        <button
          className="secondary"
          onClick={async () => {
            try {
              const saved = await api<ProductDetail>(`/api/v1/products/${params.id}/draft`, { method: "PUT", body: JSON.stringify({ values }) });
              setProduct(saved);
              setEvaluation(saved.evaluation);
              setMessage("Draft saved.");
            } catch (err) {
              setMessage(err instanceof Error ? err.message : "Save failed.");
            }
          }}
        >
          Save draft
        </button>
        <button
          className="primary"
          onClick={async () => {
            try {
              await api(`/api/v1/products/${params.id}/draft`, { method: "PUT", body: JSON.stringify({ values }) });
              await api(`/api/v1/products/${params.id}/publish`, { method: "POST" });
              setMessage("Product published.");
              await load();
            } catch (err) {
              setMessage(err instanceof Error ? err.message : "Publish failed.");
            }
          }}
        >
          Publish
        </button>
      </div>
    </Shell>
  );
}
