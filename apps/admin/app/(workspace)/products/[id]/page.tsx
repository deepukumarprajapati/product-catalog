"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import {
  Alert,
  App,
  Button,
  Card,
  Col,
  Descriptions,
  Empty,
  Flex,
  Image,
  Row,
  Segmented,
  Select,
  Skeleton,
  Tag,
  Typography,
  Upload,
} from "antd";
import { CheckCircleOutlined, EyeOutlined, FormOutlined, SaveOutlined, UploadOutlined } from "@ant-design/icons";
import { DynamicForm, DetailView, type EvaluationView, type FormField } from "@atlas/ui";
import { api } from "../../../api";
import { PageHeader } from "../../../page-header";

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

const IDENTIFIER_LABELS: Record<string, string> = {
  commercial_name: "Commercial name",
  order_code: "Variation code",
  part_number: "Part no.",
};

const EVALUATE_DEBOUNCE_MS = 250;

const { Text } = Typography;

export default function ProductEditorPage() {
  const params = useParams<{ id: string }>();
  const { message } = App.useApp();
  const [product, setProduct] = useState<ProductDetail | null>(null);
  const [values, setValues] = useState<Record<string, unknown>>({});
  const [evaluation, setEvaluation] = useState<EvaluationView>();
  const [error, setError] = useState("");
  const [view, setView] = useState<"edit" | "preview">("edit");
  const [loading, setLoading] = useState(true);
  const [evaluating, setEvaluating] = useState(false);
  const [busy, setBusy] = useState<"" | "save" | "publish" | "access" | "upload">("");
  const evaluateTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const evaluateSeq = useRef(0);

  const load = useCallback(async (id: string) => {
    setLoading(true);
    setError("");
    try {
      const data = await api<ProductDetail>(`/api/v1/products/${id}/draft`);
      setProduct(data);
      setValues(data.evaluation.values ?? {});
      setEvaluation(data.evaluation);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load product.");
      setProduct(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!params.id) return;
    void load(params.id);
    return () => clearTimeout(evaluateTimer.current);
  }, [params.id, load]);

  function onChange(next: Record<string, unknown>) {
    setValues(next);
    clearTimeout(evaluateTimer.current);
    evaluateTimer.current = setTimeout(async () => {
      const seq = ++evaluateSeq.current;
      setEvaluating(true);
      try {
        const result = await api<EvaluationView>(`/api/v1/products/${params.id}/evaluate`, {
          method: "POST",
          body: JSON.stringify({ values: next, audience: "internal" }),
        });
        if (seq === evaluateSeq.current) setEvaluation(result);
      } catch (err) {
        if (seq === evaluateSeq.current) setError(err instanceof Error ? err.message : "Evaluation failed.");
      } finally {
        if (seq === evaluateSeq.current) setEvaluating(false);
      }
    }, EVALUATE_DEBOUNCE_MS);
  }

  async function run(kind: typeof busy, action: () => Promise<void>) {
    setBusy(kind);
    setError("");
    try {
      await action();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Request failed.");
    } finally {
      setBusy("");
    }
  }

  const saveDraft = () =>
    run("save", async () => {
      const saved = await api<ProductDetail>(`/api/v1/products/${params.id}/draft`, { method: "PUT", body: JSON.stringify({ values }) });
      setProduct(saved);
      setEvaluation(saved.evaluation);
      message.success("Draft saved.");
    });

  const publish = () =>
    run("publish", async () => {
      await api(`/api/v1/products/${params.id}/draft`, { method: "PUT", body: JSON.stringify({ values }) });
      await api(`/api/v1/products/${params.id}/publish`, { method: "POST" });
      setProduct((current) => (current ? { ...current, status: "published" } : current));
      message.success("Product published.");
    });

  const changeAccess = (next: string) =>
    run("access", async () => {
      await api(`/api/v1/products/${params.id}`, { method: "PATCH", body: JSON.stringify({ accessVisibility: next }) });
      setProduct((current) => (current ? { ...current, accessVisibility: next } : current));
      message.success(`API access set to ${next}.`);
    });

  const uploadPrimaryImage = (file: File) =>
    run("upload", async () => {
      const body = new FormData();
      body.append("file", file);
      const uploaded = await api<{ id: string }>("/api/v1/media", { method: "POST", body });
      const existing = (product?.media ?? [])
        .filter((item) => item.role !== "primary")
        .map((item) => ({ mediaId: item.id, role: item.role }));
      const docs = (product?.documents ?? []).map((doc) => ({ documentId: doc.id, role: "document" }));
      const updated = await api<ProductDetail>(`/api/v1/products/${params.id}/media`, {
        method: "PUT",
        body: JSON.stringify({ links: [{ mediaId: uploaded.id, role: "primary" }, ...existing, ...docs] }),
      });
      setProduct(updated);
      setEvaluation(updated.evaluation);
      message.success("Product image uploaded.");
    });

  if (loading && !product) {
    return (
      <>
        <Skeleton active title={{ width: 320 }} paragraph={{ rows: 1 }} />
        <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
          <Col xs={24} lg={16}><Card><Skeleton active paragraph={{ rows: 10 }} /></Card></Col>
          <Col xs={24} lg={8}><Card><Skeleton active paragraph={{ rows: 6 }} /></Card></Col>
        </Row>
      </>
    );
  }

  if (!product) {
    return <Empty description={error || "Product not found."} />;
  }

  const primaryImage = product.media?.find((item) => item.role === "primary") ?? product.media?.[0];
  const identifiers = Object.entries(evaluation?.identifiers ?? {}).filter(([, item]) => item?.value);
  const completion = evaluation?.completion ?? product.completion;
  const errors = evaluation?.errors ?? [];

  return (
    <>
      <PageHeader
        title={product.name}
        crumbs={[{ label: "Products", href: "/products" }, { label: product.name }]}
        tags={
          <>
            <Tag color={product.status === "published" ? "cyan" : "gold"}>{product.status}</Tag>
            <Tag color={completion === "complete" ? "green" : "orange"}>{completion}</Tag>
          </>
        }
        extra={
          <>
            <Segmented
              value={view}
              onChange={(next) => setView(next as "edit" | "preview")}
              options={[
                { value: "edit", label: "Edit", icon: <FormOutlined /> },
                { value: "preview", label: "Preview", icon: <EyeOutlined /> },
              ]}
            />
            <Button icon={<SaveOutlined />} loading={busy === "save"} disabled={!!busy && busy !== "save"} onClick={saveDraft}>
              Save draft
            </Button>
            <Button type="primary" icon={<CheckCircleOutlined />} loading={busy === "publish"} disabled={!!busy && busy !== "publish"} onClick={publish}>
              Publish
            </Button>
          </>
        }
      />

      {error ? <Alert type="error" showIcon closable title={error} onClose={() => setError("")} style={{ marginBottom: 16 }} /> : null}

      <Row gutter={[16, 16]} align="top">
        <Col xs={24} lg={16}>
          <Card
            title={view === "edit" ? "Product data" : "Detail preview"}
            extra={evaluating ? <Text type="secondary">Updating…</Text> : null}
          >
            {view === "preview" ? (
              <DetailView evaluation={evaluation} />
            ) : (
              <>
                <DynamicForm fields={product.schema.fields} values={values} evaluation={evaluation} mode="admin" onChange={onChange} />
                <div style={{ marginTop: 16, padding: "12px 14px", borderRadius: 10, background: "#f7fbfd", border: "1px solid #d3dee6" }}>
                  <Flex gap={16} wrap>
                    {values.prefix ? (
                      <div>
                        <Text type="secondary" style={{ fontSize: 12, display: "block" }}>Prefix</Text>
                        <Text strong className="mono">{String(values.prefix)}</Text>
                      </div>
                    ) : null}
                    <div>
                      <Text type="secondary" style={{ fontSize: 12, display: "block" }}>Part no.</Text>
                      <Text strong className="mono">{evaluation?.identifiers?.part_number?.value || (values.part_number ? String(values.part_number) : "—")}</Text>
                    </div>
                    <div>
                      <Text type="secondary" style={{ fontSize: 12, display: "block" }}>Variation code</Text>
                      <Text strong className="mono">{evaluation?.identifiers?.order_code?.value || evaluation?.identifiers?.commercial_name?.value || "—"}</Text>
                    </div>
                  </Flex>
                </div>
              </>
            )}
          </Card>
        </Col>

        <Col xs={24} lg={8}>
          <Flex vertical gap={16} style={{ position: "sticky", top: 76 }}>
            <Card title="Identifiers" size="small">
              {identifiers.length ? (
                <Descriptions
                  column={1}
                  size="small"
                  layout="vertical"
                  items={identifiers.map(([kind, item]) => ({
                    key: kind,
                    label: IDENTIFIER_LABELS[kind] ?? kind,
                    children: <Text copyable className="mono">{item.value}</Text>,
                  }))}
                />
              ) : (
                <Text type="secondary">Fill required fields to generate identifiers.</Text>
              )}
              {errors.length ? (
                <Alert
                  type="warning"
                  showIcon
                  style={{ marginTop: 12 }}
                  title={`${errors.length} validation issue${errors.length > 1 ? "s" : ""}`}
                  description={errors.slice(0, 4).map((item) => <div key={item.path}>{item.message}</div>)}
                />
              ) : null}
            </Card>

            <Card title="Product image" size="small">
              <Flex gap={14} align="center">
                <div className="product-thumb">
                  {primaryImage ? (
                    <Image
                      src={`/api/v1/media/${primaryImage.id}`}
                      alt={primaryImage.altText || product.name}
                      width={112}
                      height={112}
                      style={{ objectFit: "contain" }}
                    />
                  ) : (
                    <Text type="secondary">No image</Text>
                  )}
                </div>
                <Flex vertical gap={6}>
                  <Upload
                    accept="image/jpeg,image/png,image/webp,image/svg+xml"
                    showUploadList={false}
                    beforeUpload={(file) => {
                      void uploadPrimaryImage(file);
                      return false;
                    }}
                  >
                    <Button icon={<UploadOutlined />} loading={busy === "upload"}>
                      {primaryImage ? "Replace" : "Upload"}
                    </Button>
                  </Upload>
                  <Text type="secondary" style={{ fontSize: 12 }}>JPEG, PNG, WebP or SVG up to 10 MB.</Text>
                </Flex>
              </Flex>
            </Card>

            <Card title="API access" size="small">
              <Select
                value={product.accessVisibility ?? "public"}
                onChange={changeAccess}
                loading={busy === "access"}
                options={ACCESS_OPTIONS}
                style={{ width: "100%" }}
                popupMatchSelectWidth={false}
              />
              <Text type="secondary" style={{ display: "block", marginTop: 8, fontSize: 12 }}>
                Catalog access is <strong>{product.catalog?.visibility ?? "public"}</strong>. Product access can only narrow it.
              </Text>
            </Card>
          </Flex>
        </Col>
      </Row>
    </>
  );
}
