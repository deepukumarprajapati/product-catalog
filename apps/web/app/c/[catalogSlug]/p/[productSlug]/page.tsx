"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { DynamicForm, DetailView, type EvaluationView, type FormField } from "@atlas/ui";
import { CatalogShell } from "../../../../catalog-shell";
import { api } from "../../../../api";

type ProductDetail = {
  id: string;
  name: string;
  slug: string;
  recordKind: string;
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

  useEffect(() => {
    api<ProductDetail>(`/api/v1/public/catalogs/${params.catalogSlug}/products/${params.productSlug}`)
      .then((data) => {
        setProduct(data);
        setValues(data.evaluation.values ?? {});
        setEvaluation(data.evaluation);
        setIdentifier(data.evaluation.identifiers?.commercial_name?.value ?? data.primaryIdentifier ?? "");
        if (data.recordKind !== "family_entry") setTab("details");
      })
      .catch((err) => setMessage(err.message));
  }, [params.catalogSlug, params.productSlug]);

  const parts = evaluation?.identifiers?.commercial_name?.parts ?? [];
  const image = product?.media.find((item) => item.role === "primary") ?? product?.media[0];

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
      setIdentifier(result.identifiers?.commercial_name?.value ?? identifier);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Evaluation failed.");
    } finally {
      setBusy(false);
    }
  }

  const accessories = useMemo(() => product?.relations.filter((item) => item.type === "accessory") ?? [], [product]);

  if (!product) {
    return (
      <CatalogShell catalogSlug={params.catalogSlug}>
        <div className="panel">{message || "Loading product…"}</div>
      </CatalogShell>
    );
  }

  return (
    <CatalogShell catalogSlug={params.catalogSlug}>
      <div className="panel">
        <div className="product-head">
          <div>
            {image ? <img src={`/api/v1/media/${image.id}`} alt={image.altText || product.name} /> : <div className="muted">No image</div>}
          </div>
          <div>
            <div className="muted">{product.name}</div>
            <div className="row">
              <input value={identifier} onChange={(event) => setIdentifier(event.target.value)} />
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
                  setIdentifier(result.identifiers?.commercial_name?.value ?? identifier);
                  setMessage("");
                }}
              >
                Apply ID
              </button>
            </div>
            <div className="identifier">{evaluation?.identifiers?.commercial_name?.value}</div>
            <div className="parts">
              {parts.map((part) => <span key={part.key}>{part.value}: {part.meaning}</span>)}
            </div>
            <p>{String(values.description ?? "")}</p>
            <div className="row">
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
              <a className="secondary" href={`/api/v1/products/${product.id}/datasheet`}>Data Sheet</a>
              <button
                className="secondary"
                onClick={async () => {
                  const share = await api<{ code: string }>(`/api/v1/products/${product.id}/shares`, { method: "POST", body: JSON.stringify({ values }) });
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
                  const result = await api<EvaluationView>(`/api/v1/products/${product.id}/reset`, { method: "POST", body: JSON.stringify({ values }) });
                  setEvaluation(result);
                  setValues(result.values ?? {});
                }}
              >
                Reset All
              </button>
            </div>
            {busy ? <p className="muted">Recalculating…</p> : null}
            {message ? <p className="muted">{message}</p> : null}
            <p className="muted">Status: {evaluation?.completion}</p>
          </div>
        </div>

        <div className="tabs">
          {product.recordKind === "family_entry" ? <button className={tab === "configure" ? "active" : ""} onClick={() => setTab("configure")}>Configure</button> : null}
          <button className={tab === "details" ? "active" : ""} onClick={() => setTab("details")}>Details</button>
          <button className={tab === "downloads" ? "active" : ""} onClick={() => setTab("downloads")}>Downloads</button>
          <button className={tab === "accessories" ? "active" : ""} onClick={() => setTab("accessories")}>Accessories</button>
        </div>

        {tab === "configure" ? <DynamicForm fields={product.schema.fields} values={values} evaluation={evaluation} mode="configure" onChange={evaluate} /> : null}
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
          ) : <p className="muted">No documents are available for this product.</p>
        ) : null}
        {tab === "accessories" ? (
          accessories.length ? (
            <ul>
              {accessories.map((item) => (
                <li key={item.id}>
                  <Link href={`/c/${params.catalogSlug}/p/${item.slug}`}>{item.name}</Link> · {item.identifier}
                </li>
              ))}
            </ul>
          ) : <p className="muted">No accessories are available for this product.</p>
        ) : null}
      </div>
    </CatalogShell>
  );
}
