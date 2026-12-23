"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { DynamicForm, DetailView, type EvaluationView, type FormField } from "@atlas/ui";
import { api } from "../../../../api";
import { useActiveCategory } from "../../../../catalog-shell";

type ProductDetail = {
  id: string;
  name: string;
  slug: string;
  recordKind: string;
  categoryId?: string;
  primaryIdentifier?: string;
  catalog: { slug: string };
  schema: { fields: FormField[] };
  evaluation: EvaluationView;
  media: Array<{ id: string; altText: string; role: string }>;
  documents: Array<{ id: string; title: string; description: string; version: string; mediaId: string }>;
  relations: Array<{ type: string; id: string; name: string; slug: string; identifier?: string }>;
};

export default function ProductPage() {
  const params = useParams<{ catalogSlug: string; productSlug: string }>();
  const [product, setProduct] = useState<ProductDetail | null>(null);
  const [values, setValues] = useState<Record<string, unknown>>({});
  const [evaluation, setEvaluation] = useState<EvaluationView>();
  const [tab, setTab] = useState("configure");
  const [identifier, setIdentifier] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useActiveCategory(product?.categoryId);

  useEffect(() => {
    let cancelled = false;
    setMessage("");
    setProduct(null);
    api<ProductDetail>(
      `/api/v1/public/catalogs/${params.catalogSlug}/products/${params.productSlug}`,
      {},
      { retries: 4 },
    )
      .then((data) => {
        if (cancelled) return;
        setProduct(data);
        setValues(data.evaluation.values ?? {});
        setEvaluation(data.evaluation);
        setIdentifier(data.evaluation.identifiers?.commercial_name?.value ?? data.primaryIdentifier ?? "");
        if (data.recordKind !== "family_entry") setTab("details");
      })
      .catch((err) => {
        if (!cancelled) setMessage(err instanceof Error ? err.message : "Request failed.");
      });
    return () => {
      cancelled = true;
    };
  }, [params.catalogSlug, params.productSlug]);

  const parts = evaluation?.identifiers?.commercial_name?.parts ?? [];
  const image = product?.media.find((item) => item.role === "primary") ?? product?.media[0];
  const accessories = useMemo(() => product?.relations.filter((item) => item.type === "accessory") ?? [], [product]);

  function syncUrlToId(nextId?: string) {
    if (!nextId || typeof window === "undefined") return;
    const nextPath = `/c/${params.catalogSlug}/p/${encodeURIComponent(nextId)}`;
    if (window.location.pathname !== nextPath) {
      window.history.replaceState(null, "", nextPath);
    }
  }

  async function evaluate(next: Record<string, unknown>) {
    if (!product) return;
    setValues(next);
    setBusy(true);
    try {
      const result = await api<EvaluationView>(`/api/v1/products/${product.id}/evaluate`, {
        method: "POST",
        body: JSON.stringify({ values: next }),
      });
      setEvaluation(result);
      const nextId = result.identifiers?.commercial_name?.value;
      if (nextId) {
        setIdentifier(nextId);
        syncUrlToId(nextId);
      }
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Evaluation failed.");
    } finally {
      setBusy(false);
    }
  }

  if (!product) {
    return (<div className="panel">{message || "Loading product…"}</div>);
  }

  const liveId = evaluation?.identifiers?.commercial_name?.value ?? product.primaryIdentifier ?? "";
  const variationCode = evaluation?.identifiers?.order_code?.value || liveId;
  const partNumber = evaluation?.identifiers?.part_number?.value || "";

  return (
    <>
      <div className="id-sticky-slot">
        <div className="id-sticky" aria-live="polite">
          <div>
            <div className="id-sticky-label">Live variation code · updates from configuration</div>
            <div className="id-sticky-value">{liveId || "Select options below to generate variation code"}</div>
            <div className="id-sticky-sub">
              <span>Part no: {partNumber || "Not assigned for this configuration"}</span>
              {variationCode ? <span>Variation code: {variationCode}</span> : null}
            </div>
          </div>
          <div className="id-sticky-meta">
            <span className="badge">{product.name}</span>
            <span className="badge">{evaluation?.completion ?? "ready"}</span>
            {busy ? <span className="badge">Recalculating…</span> : null}
          </div>
        </div>
      </div>

      <div className="panel">
        <div className="product-stage">
          <div className="media-frame">
            {image ? (
              <img src={`/api/v1/media/${image.id}`} alt={image.altText || product.name} />
            ) : (
              <div className="muted" style={{ padding: 24, textAlign: "center" }}>
                Technical product view
              </div>
            )}
          </div>

          <div>
            <h1 className="product-title">{product.name}</h1>
            <p className="muted" style={{ marginTop: 0 }}>
              {String(values.description ?? "Published catalog product with live identifiers and details.")}
            </p>

            <div className="id-panel">
              <div className="id-panel-title">Two ways to work with product ID</div>
              <p className="muted" style={{ marginTop: 0, marginBottom: 10 }}>
                Configure options → ID is generated automatically. Or paste a known ID → Apply ID loads that configuration and details.
              </p>
              <div className="row">
                <input
                  value={identifier}
                  onChange={(event) => setIdentifier(event.target.value)}
                  aria-label="Commercial name or order code"
                  placeholder="Paste commercial name or order code"
                  style={{ maxWidth: 360 }}
                />
                <button
                  className="secondary"
                  onClick={async () => {
                    const result = await api<EvaluationView & { explodeError?: string }>(`/api/v1/products/${product.id}/explode`, {
                      method: "POST",
                      body: JSON.stringify({ identifier, values }),
                    });
                    if (result.explodeError) {
                      setMessage(result.explodeError);
                      return;
                    }
                    setEvaluation(result);
                    setValues(result.values ?? values);
                    const nextId = result.identifiers?.commercial_name?.value ?? identifier;
                    setIdentifier(nextId);
                    syncUrlToId(nextId);
                    setMessage("Configuration loaded from ID.");
                    setTab(product.recordKind === "family_entry" ? "configure" : "details");
                  }}
                >
                  Apply ID
                </button>
              </div>
            </div>

            <div className="identifier">{liveId}</div>
            {parts.length ? (
              <div className="code-breakdown">
                <div className="code-breakdown-title">Product code breakdown</div>
                <div className="code-breakdown-grid">
                  {parts.map((part, index) => (
                    <div key={`${part.key}-${index}`} className="code-breakdown-item">
                      <code className="code-token">{part.value}</code>
                      <span className="code-arrow">→</span>
                      <span className="code-meaning">{part.meaning}</span>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            <div className="action-row">
              <button
                className="secondary"
                onClick={() => {
                  const current = JSON.parse(localStorage.getItem("atlas_compare") ?? "[]") as string[];
                  localStorage.setItem("atlas_compare", JSON.stringify([...new Set([...current, product.id])].slice(0, 4)));
                  setMessage("Added to compare.");
                }}
              >
                Compare
              </button>
              <a className="secondary" href={`/api/v1/products/${product.id}/datasheet`}>Data sheet</a>
              <button
                className="secondary"
                onClick={async () => {
                  const share = await api<{ code: string }>(`/api/v1/products/${product.id}/shares`, {
                    method: "POST",
                    body: JSON.stringify({ values }),
                  });
                  const url = `${window.location.origin}/c/${params.catalogSlug}/s/${share.code}`;
                  await navigator.clipboard.writeText(url);
                  setMessage("Share link copied.");
                }}
              >
                Share
              </button>
              <button
                className="secondary"
                onClick={async () => {
                  const result = await api<EvaluationView>(`/api/v1/products/${product.id}/reset`, {
                    method: "POST",
                    body: JSON.stringify({ values }),
                  });
                  setEvaluation(result);
                  setValues(result.values ?? {});
                  const nextId = result.identifiers?.commercial_name?.value;
                  if (nextId) {
                    setIdentifier(nextId);
                    syncUrlToId(nextId);
                  }
                }}
              >
                Reset
              </button>
            </div>

            <div className="row" style={{ marginTop: 12 }}>
              {busy ? <span className="badge">Recalculating…</span> : null}
              <span className="badge">{evaluation?.completion ?? "ready"}</span>
              {message ? <span className="muted">{message}</span> : null}
            </div>
          </div>
        </div>

        <div className="tabs">
          {product.recordKind === "family_entry" ? (
            <button className={tab === "configure" ? "active" : ""} onClick={() => setTab("configure")}>Configure</button>
          ) : null}
          <button className={tab === "details" ? "active" : ""} onClick={() => setTab("details")}>Details</button>
          <button className={tab === "downloads" ? "active" : ""} onClick={() => setTab("downloads")}>Downloads</button>
          <button className={tab === "accessories" ? "active" : ""} onClick={() => setTab("accessories")}>Accessories</button>
        </div>

        {tab === "configure" ? (
          <DynamicForm fields={product.schema.fields} values={values} evaluation={evaluation} mode="configure" onChange={evaluate} />
        ) : null}
        {tab === "details" ? <DetailView evaluation={evaluation} /> : null}
        {tab === "downloads" ? (
          product.documents.length ? (
            <ul>
              {product.documents.map((doc) => (
                <li key={doc.id}>
                  <a href={`/api/v1/media/${doc.mediaId}`}>{doc.title}</a>
                  <div className="muted">{doc.description} {doc.version}</div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">No documents are available for this product.</p>
          )
        ) : null}
        {tab === "accessories" ? (
          accessories.length ? (
            <div className="product-grid">
              {accessories.map((item) => (
                <Link key={item.id} href={`/c/${params.catalogSlug}/p/${item.slug}`} className="product-card">
                  <span className="family">Accessory</span>
                  <h3>{item.name}</h3>
                  <div className="id-line">{item.identifier || item.slug}</div>
                </Link>
              ))}
            </div>
          ) : (
            <p className="muted">No accessories are available for this product.</p>
          )
        ) : null}
      </div>
    </>
  );
}
