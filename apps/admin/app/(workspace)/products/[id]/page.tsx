"use client";

import { useEffect, useState, useTransition } from "react";
import { useParams } from "next/navigation";
import { Spin } from "antd";
import { DynamicForm, DetailView, type EvaluationView, type FormField } from "@atlas/ui";
import { api } from "../../../api";

type MediaItem = { id: string; altText: string; role: string; filename?: string; mimeType?: string };

type ProductDetail = {
  id: string;
  name: string;
  status: string;
  accessVisibility?: string;
  primaryIdentifier?: string;
  completion: string;
  catalog?: { visibility?: string };
  schema: { fields: FormField[] };
  evaluation: EvaluationView;
  media?: MediaItem[];
  documents?: Array<{ id: string; mediaId: string }>;
};

const ACCESS_OPTIONS = [
  { value: "public", label: "Public — no authentication (if catalog is also public)" },
  { value: "authenticated", label: "Authenticated — login or API token required" },
  { value: "customer_group", label: "Customer group — customers and staff only" },
];

export default function ProductEditorPage() {
  const params = useParams<{ id: string }>();
  const [product, setProduct] = useState<ProductDetail | null>(null);
  const [values, setValues] = useState<Record<string, unknown>>({});
  const [evaluation, setEvaluation] = useState<EvaluationView>();
  const [message, setMessage] = useState("");
  const [preview, setPreview] = useState(false);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [, startTransition] = useTransition();

  async function load(id: string) {
    setLoading(true);
    setMessage("");
    try {
      const data = await api<ProductDetail>(`/api/v1/products/${id}/draft`);
      startTransition(() => {
        setProduct(data);
        setValues(data.evaluation.values ?? {});
        setEvaluation(data.evaluation);
        setPreview(false);
      });
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Failed to load product.");
      setProduct(null);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!params.id) return;
    void load(params.id);
  }, [params.id]);

  async function onChange(next: Record<string, unknown>) {
    setValues(next);
    const result = await api<EvaluationView>(`/api/v1/products/${params.id}/evaluate`, {
      method: "POST",
      body: JSON.stringify({ values: next, audience: "internal" }),
    });
    setEvaluation(result);
  }

  async function changeAccess(next: string) {
    setMessage("");
    await api(`/api/v1/products/${params.id}`, {
      method: "PATCH",
      body: JSON.stringify({ accessVisibility: next }),
    });
    await load(params.id);
    setMessage(`Product API access set to ${next}.`);
  }

  async function uploadPrimaryImage(file: File) {
    setUploading(true);
    setMessage("");
    try {
      const body = new FormData();
      body.append("file", file);
      const uploaded = await api<{ id: string }>("/api/v1/media", { method: "POST", body });
      const existing = (product?.media ?? [])
        .filter((item) => item.role !== "primary")
        .map((item) => ({ mediaId: item.id, role: item.role }));
      const docs = (product?.documents ?? []).map((doc) => ({ documentId: doc.id, role: "document" }));
      const updated = await api<ProductDetail>(`/api/v1/products/${params.id}/media`, {
        method: "PUT",
        body: JSON.stringify({
          links: [{ mediaId: uploaded.id, role: "primary" }, ...existing, ...docs],
        }),
      });
      setProduct(updated);
      setEvaluation(updated.evaluation);
      setMessage("Product image uploaded.");
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Image upload failed.");
    } finally {
      setUploading(false);
    }
  }

  if (!product && loading) {
    return (
      <div style={{ display: "grid", placeItems: "center", minHeight: 240 }}>
        <Spin description="Loading product…" />
      </div>
    );
  }

  if (!product) {
    return <p>{message || "Product not found."}</p>;
  }

  const primaryImage = product.media?.find((item) => item.role === "primary") ?? product.media?.[0];

  return (
    <div style={{ position: "relative", opacity: loading ? 0.72 : 1, transition: "opacity 120ms ease" }}>
      {loading ? (
        <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", zIndex: 1 }}>
          <Spin />
        </div>
      ) : null}
      <h1>{product.name}</h1>
      <div className="row">
        <span className="badge">{product.status}</span>
        <span className="badge">{product.accessVisibility ?? "public"}</span>
        <strong>{evaluation?.identifiers?.commercial_name?.value ?? product.primaryIdentifier}</strong>
        <span className="muted">{evaluation?.completion ?? product.completion}</span>
      </div>
      {message ? <div className="error-banner">{message}</div> : null}

      <div className="panel" style={{ marginTop: 16 }}>
        <h2>Product image</h2>
        <p className="muted" style={{ marginTop: 0 }}>
          Upload a primary image for the public catalog product page. JPEG, PNG, WebP, or SVG up to 10 MB.
        </p>
        <div className="row" style={{ alignItems: "flex-start" }}>
          <div
            style={{
              width: 140,
              height: 140,
              borderRadius: 14,
              border: "1px solid #cfdce5",
              overflow: "hidden",
              display: "grid",
              placeItems: "center",
              background: "#f7fbfd",
            }}
          >
            {primaryImage ? (
              <img src={`/api/v1/media/${primaryImage.id}`} alt={primaryImage.altText || product.name} style={{ width: "100%", height: "100%", objectFit: "contain" }} />
            ) : (
              <span className="muted">No image</span>
            )}
          </div>
          <div className="field" style={{ marginBottom: 0, maxWidth: 360 }}>
            <label className="field-label" htmlFor="product-image">Upload image</label>
            <input
              id="product-image"
              type="file"
              accept="image/jpeg,image/png,image/webp,image/svg+xml"
              disabled={uploading}
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (!file) return;
                void uploadPrimaryImage(file).finally(() => {
                  event.target.value = "";
                });
              }}
            />
            {uploading ? <span className="help">Uploading…</span> : null}
          </div>
        </div>
      </div>

      <div className="panel" style={{ marginTop: 16 }}>
        <h2>API access</h2>
        <p className="muted" style={{ marginTop: 0 }}>
          Use this to require authentication for one product inside a public catalog, or to open a product again for anonymous API use.
          Catalog access is currently <strong>{product.catalog?.visibility ?? "public"}</strong>.
        </p>
        <select
          value={product.accessVisibility ?? "public"}
          onChange={(event) => changeAccess(event.target.value).catch((err) => setMessage(err.message))}
          style={{ maxWidth: 460 }}
        >
          {ACCESS_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>{option.label}</option>
          ))}
        </select>
      </div>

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
              await load(params.id);
            } catch (err) {
              setMessage(err instanceof Error ? err.message : "Publish failed.");
            }
          }}
        >
          Publish
        </button>
      </div>
    </div>
  );
}
