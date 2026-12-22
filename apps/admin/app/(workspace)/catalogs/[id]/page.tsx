"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { useParams, useRouter } from "next/navigation";
import { Alert, App, Button, Card, Col, Empty, Flex, Form, Input, Row, Select, Skeleton, Tag, Tree, Typography } from "antd";
import { ApartmentOutlined, CloudUploadOutlined, FolderAddOutlined, PlusOutlined } from "@ant-design/icons";
import { api } from "../../../api";
import { PageHeader } from "../../../page-header";

type Category = { id: string; name: string; slug: string; count: number; children: Category[] };
type Family = { id: string; name: string; slug: string; kind: string; status: string };
type Catalog = { id: string; name: string; slug: string; visibility: string; status: string };

const VISIBILITY_OPTIONS = [
  { value: "public", label: "Public — anyone can use the API without login" },
  { value: "authenticated", label: "Authenticated — login or API token required" },
  { value: "customer_group", label: "Customer group — customers and staff only" },
];

const { Text } = Typography;

type TreeNode = { key: string; title: ReactNode; children?: TreeNode[] };

function toTree(nodes: Category[]): TreeNode[] {
  return nodes.map((node) => ({
    key: node.id,
    title: (
      <span>
        {node.name} <Text type="secondary">({node.count})</Text>
      </span>
    ),
    children: node.children?.length ? toTree(node.children) : undefined,
  }));
}

function flattenCategories(nodes: Category[], prefix = ""): Array<{ id: string; label: string }> {
  return nodes.flatMap((node) => {
    const label = prefix ? `${prefix} / ${node.name}` : node.name;
    return [{ id: node.id, label }, ...flattenCategories(node.children ?? [], label)];
  });
}

export default function CatalogDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { message } = App.useApp();
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [families, setFamilies] = useState<Family[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<"" | "category" | "family" | "visibility" | "publish">("");
  const [error, setError] = useState("");
  const [categoryForm] = Form.useForm<{ name: string; parentId?: string }>();
  const [familyForm] = Form.useForm<{ name: string; categoryId: string; kind: string }>();

  const options = useMemo(() => flattenCategories(categories), [categories]);
  const treeData = useMemo(() => toTree(categories), [categories]);

  const load = useCallback(async () => {
    const [nextCatalog, nextCategories, nextFamilies] = await Promise.all([
      api<Catalog>(`/api/v1/catalogs/${params.id}`),
      api<Category[]>(`/api/v1/catalogs/${params.id}/categories`),
      api<Family[]>(`/api/v1/catalogs/${params.id}/families`),
    ]);
    setCatalog(nextCatalog);
    setCategories(nextCategories);
    setFamilies(nextFamilies);
  }, [params.id]);

  useEffect(() => {
    setLoading(true);
    load()
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [load]);

  useEffect(() => {
    if (loading || !options[0] || familyForm.getFieldValue("categoryId")) return;
    familyForm.setFieldValue("categoryId", options[0].id);
  }, [loading, options, familyForm]);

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

  const addCategory = (fields: { name: string; parentId?: string }) =>
    run("category", async () => {
      await api(`/api/v1/catalogs/${params.id}/categories`, {
        method: "POST",
        body: JSON.stringify({ name: fields.name, parentId: fields.parentId || undefined }),
      });
      categoryForm.resetFields();
      await load();
      message.success(`Category “${fields.name}” created.`);
    });

  const addFamily = (fields: { name: string; categoryId: string; kind: string }) =>
    run("family", async () => {
      const family = await api<Family>(`/api/v1/catalogs/${params.id}/families`, {
        method: "POST",
        body: JSON.stringify(fields),
      });
      message.success(`Family “${family.name}” created.`);
      router.push(`/families/${family.id}`);
    });

  const changeVisibility = (next: string) =>
    run("visibility", async () => {
      const updated = await api<Catalog>(`/api/v1/catalogs/${params.id}`, {
        method: "PATCH",
        body: JSON.stringify({ visibility: next }),
      });
      setCatalog(updated);
      message.success(`Catalog access set to ${next}.`);
    });

  const publish = () =>
    run("publish", async () => {
      await api(`/api/v1/catalogs/${params.id}/publish`, { method: "POST" });
      setCatalog((current) => (current ? { ...current, status: "published" } : current));
      message.success("Catalog published.");
    });

  if (loading && !catalog) {
    return (
      <>
        <Skeleton active title={{ width: 280 }} paragraph={{ rows: 1 }} />
        <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
          <Col xs={24} lg={12}><Card><Skeleton active paragraph={{ rows: 6 }} /></Card></Col>
          <Col xs={24} lg={12}><Card><Skeleton active paragraph={{ rows: 6 }} /></Card></Col>
        </Row>
      </>
    );
  }

  return (
    <>
      <PageHeader
        title={catalog?.name ?? "Catalog"}
        crumbs={[{ label: "Catalogs", href: "/catalogs" }, { label: catalog?.name ?? "Catalog" }]}
        description="Organize categories and product families, and control who can read this catalog over the API."
        tags={
          catalog ? (
            <>
              <Tag color={catalog.status === "published" ? "cyan" : "default"}>{catalog.status}</Tag>
              <Tag className="mono">{catalog.slug}</Tag>
            </>
          ) : null
        }
        extra={
          <>
            <Select
              value={catalog?.visibility ?? "public"}
              onChange={changeVisibility}
              loading={busy === "visibility"}
              options={VISIBILITY_OPTIONS}
              style={{ width: 300 }}
              popupMatchSelectWidth={false}
            />
            <Button type="primary" icon={<CloudUploadOutlined />} loading={busy === "publish"} onClick={publish}>
              Publish catalog
            </Button>
          </>
        }
      />

      {error ? <Alert type="error" showIcon closable title={error} onClose={() => setError("")} style={{ marginBottom: 16 }} /> : null}

      <Row gutter={[16, 16]} align="top">
        <Col xs={24} lg={12}>
          <Card title={<Flex gap={8}><ApartmentOutlined />Categories</Flex>}>
            {treeData.length ? (
              <Tree treeData={treeData} defaultExpandAll selectedKeys={[]} showLine blockNode />
            ) : (
              <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No categories yet" />
            )}
            <Form form={categoryForm} layout="vertical" onFinish={addCategory} style={{ marginTop: 16 }} requiredMark={false}>
              <Row gutter={8}>
                <Col flex="1 1 180px">
                  <Form.Item name="name" rules={[{ required: true, message: "Enter a category name" }]} style={{ marginBottom: 8 }}>
                    <Input placeholder="New category name" />
                  </Form.Item>
                </Col>
                <Col flex="1 1 180px">
                  <Form.Item name="parentId" style={{ marginBottom: 8 }}>
                    <Select
                      allowClear
                      placeholder="Top-level category"
                      options={options.map((item) => ({ value: item.id, label: item.label }))}
                    />
                  </Form.Item>
                </Col>
              </Row>
              <Button htmlType="submit" icon={<FolderAddOutlined />} loading={busy === "category"}>
                Add category
              </Button>
            </Form>
          </Card>
        </Col>

        <Col xs={24} lg={12}>
          <Card title="Product families">
            {families.length ? (
              <div className="family-list">
                {families.map((family) => (
                  <Link key={family.id} href={`/families/${family.id}`} className="family-row">
                    <span>
                      <strong>{family.name}</strong>
                      <Text type="secondary">{family.kind === "configurable" ? "Configurable family" : "Fixed product family"}</Text>
                    </span>
                    <Tag color={family.status === "published" ? "cyan" : "gold"}>{family.status}</Tag>
                  </Link>
                ))}
              </div>
            ) : (
              <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No families yet" />
            )}
            <Form
              form={familyForm}
              layout="vertical"
              onFinish={addFamily}
              initialValues={{ kind: "fixed" }}
              style={{ marginTop: 16 }}
              requiredMark={false}
            >
              <Form.Item name="name" rules={[{ required: true, message: "Enter a family name" }]} style={{ marginBottom: 8 }}>
                <Input placeholder="New family name" />
              </Form.Item>
              <Row gutter={8}>
                <Col flex="1 1 180px">
                  <Form.Item name="categoryId" rules={[{ required: true, message: "Pick a category" }]} style={{ marginBottom: 8 }}>
                    <Select placeholder="Category" options={options.map((item) => ({ value: item.id, label: item.label }))} />
                  </Form.Item>
                </Col>
                <Col flex="1 1 180px">
                  <Form.Item name="kind" style={{ marginBottom: 8 }}>
                    <Select
                      options={[
                        { value: "fixed", label: "Fixed product family" },
                        { value: "configurable", label: "Configurable family" },
                      ]}
                    />
                  </Form.Item>
                </Col>
              </Row>
              <Button type="primary" htmlType="submit" icon={<PlusOutlined />} loading={busy === "family"} disabled={!options.length}>
                Add family
              </Button>
            </Form>
          </Card>
        </Col>
      </Row>
    </>
  );
}
