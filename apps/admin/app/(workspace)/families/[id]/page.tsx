"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Alert, App, Button, Card, Flex, Form, Input, Skeleton, Space, Tag, Typography } from "antd";
import { CheckCircleOutlined, PlusOutlined, SaveOutlined, SettingOutlined } from "@ant-design/icons";
import { api } from "../../../api";
import { PageHeader } from "../../../page-header";
import { SchemaBuilder, type SchemaDefinition } from "../../../schema-builder";

type Family = {
  id: string;
  name: string;
  kind: string;
  activeSchemaVersionId?: string;
  catalogId?: string;
  schemas: Array<{ id: string; versionNumber: number; status: string; definition: SchemaDefinition }>;
};

const emptySchema: SchemaDefinition = {
  schemaFormat: 1,
  familyKey: "new-family",
  title: "New family",
  sections: [{ key: "main", label: "Details", fields: ["name", "prefix", "part_number", "description"] }],
  fields: [
    { key: "name", type: "text", label: "Name", required: true, flags: { listable: true, searchable: true } },
    {
      key: "prefix",
      type: "text",
      label: "Code prefix",
      helpText: "Shared prefix used at the start of both Part no. and Variation code (e.g. ABV, BVHD).",
      flags: { listable: true, searchable: true },
    },
    {
      key: "part_number",
      type: "text",
      label: "Part no.",
      helpText: "Unique product part number starting with the prefix (e.g. ABV-HDR-343-3454).",
      flags: { listable: true, searchable: true },
    },
    { key: "description", type: "textarea", label: "Description", flags: { searchable: true, comparable: true } },
  ],
  rules: [],
  formulas: [],
  identifierSchemes: [
    {
      kind: "commercial_name",
      mode: "template",
      template: "{prefix}-{name}",
      primary: true,
      explodeEnabled: true,
    },
    {
      kind: "order_code",
      mode: "template",
      template: "{prefix}-{name}",
      explodeEnabled: true,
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
        { label: "Prefix", path: "prefix" },
        { label: "Part no.", path: "part_number" },
        { label: "Description", path: "description" },
      ],
    },
  ],
  listColumns: ["name", "prefix", "part_number"],
};

const STATUS_COLORS: Record<string, string> = { published: "cyan", draft: "gold", archived: "default" };

const { Text } = Typography;

export default function FamilyPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { message } = App.useApp();
  const [family, setFamily] = useState<Family | null>(null);
  const [definition, setDefinition] = useState<SchemaDefinition>(emptySchema);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<"" | "save" | "publish" | "product">("");
  const [productForm] = Form.useForm<{ name: string }>();

  const load = useCallback(async () => {
    const data = await api<Family>(`/api/v1/families/${params.id}`);
    setFamily(data);
    const current = data.schemas[0];
    if (current?.definition) {
      setDefinition({ ...emptySchema, ...current.definition, fields: current.definition.fields ?? [] });
    } else {
      setDefinition({
        ...emptySchema,
        familyKey: data.name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
        title: data.name,
      });
    }
    return data;
  }, [params.id]);

  useEffect(() => {
    load().catch((err) => setError(err.message));
  }, [load]);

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

  async function saveDraft(current: Family) {
    const latest = current.schemas[0];
    if (latest && latest.status === "draft") {
      await api(`/api/v1/schemas/${latest.id}`, { method: "PUT", body: JSON.stringify(definition) });
      return latest.id;
    }
    const created = await api<{ id: string }>(`/api/v1/families/${current.id}/schemas`, {
      method: "POST",
      body: JSON.stringify(definition),
    });
    return created.id;
  }

  const save = () =>
    run("save", async () => {
      if (!family) return;
      const schemaId = await saveDraft(family);
      if (schemaId !== family.schemas[0]?.id) await load();
      message.success("Schema draft saved.");
    });

  const publish = () =>
    run("publish", async () => {
      if (!family) return;
      const schemaId = await saveDraft(family);
      await api(`/api/v1/schemas/${schemaId}/publish`, { method: "POST" });
      await load();
      message.success("Schema published.");
    });

  const createProduct = (fields: { name: string }) =>
    run("product", async () => {
      const product = await api<{ id: string }>(`/api/v1/families/${params.id}/products`, {
        method: "POST",
        body: JSON.stringify({ name: fields.name }),
      });
      router.push(`/products/${product.id}`);
    });

  if (!family && !error) {
    return (
      <>
        <Skeleton active title={{ width: 280 }} paragraph={{ rows: 1 }} />
        <Card style={{ marginTop: 16 }}><Skeleton active paragraph={{ rows: 10 }} /></Card>
      </>
    );
  }

  const latest = family?.schemas[0];

  return (
    <>
      <PageHeader
        title={family?.name ?? "Family"}
        crumbs={[
          { label: "Catalogs", href: "/catalogs" },
          ...(family?.catalogId ? [{ label: "Catalog", href: `/catalogs/${family.catalogId}` }] : []),
          { label: family?.name ?? "Family" },
        ]}
        description="Define the schema for this family, then create products that use it."
        tags={
          <>
            <Tag>{family?.kind === "configurable" ? "Configurable" : "Fixed"}</Tag>
            {latest ? <Tag color={STATUS_COLORS[latest.status] ?? "default"}>Schema v{latest.versionNumber} · {latest.status}</Tag> : <Tag>No schema</Tag>}
          </>
        }
        extra={
          <>
            <Link href={`/families/${params.id}/schema`}>
              <Button icon={<SettingOutlined />}>Full schema designer</Button>
            </Link>
            <Button icon={<SaveOutlined />} loading={busy === "save"} disabled={!!busy && busy !== "save"} onClick={save}>
              Save draft
            </Button>
            <Button type="primary" icon={<CheckCircleOutlined />} loading={busy === "publish"} disabled={!!busy && busy !== "publish"} onClick={publish}>
              Publish schema
            </Button>
          </>
        }
      />

      {error ? <Alert type="error" showIcon closable title={error} onClose={() => setError("")} style={{ marginBottom: 16 }} /> : null}

      <Flex vertical gap={16}>
        <Card title="Create product in this family" size="small">
          <Form form={productForm} layout="inline" onFinish={createProduct} requiredMark={false}>
            <Form.Item name="name" rules={[{ required: true, message: "Enter a product name" }]} style={{ flex: "1 1 280px" }}>
              <Input placeholder="Product name" />
            </Form.Item>
            <Button type="primary" htmlType="submit" icon={<PlusOutlined />} loading={busy === "product"}>
              Create product
            </Button>
          </Form>
        </Card>

        <Card
          title="Schema"
          extra={
            family?.schemas.length ? (
              <Space size={4} wrap>
                <Text type="secondary">Versions:</Text>
                {family.schemas.map((schema) => (
                  <Tag key={schema.id} color={STATUS_COLORS[schema.status] ?? "default"}>
                    v{schema.versionNumber} {schema.status}
                  </Tag>
                ))}
              </Space>
            ) : (
              <Text type="secondary">No versions yet — save a draft to create one.</Text>
            )
          }
        >
          <SchemaBuilder definition={definition} onChange={setDefinition} showAdvancedJson />
        </Card>
      </Flex>
    </>
  );
}
