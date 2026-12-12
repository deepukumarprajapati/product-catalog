"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Alert, Button, Card, Input, Select, Space, Table, Tag, Typography } from "antd";
import { PlusOutlined, EditOutlined, SearchOutlined } from "@ant-design/icons";
import { api } from "../../api";

type Catalog = { id: string; name: string };
type Family = { id: string; name: string; kind: string; status: string };
type Product = {
  id: string;
  name: string;
  primaryIdentifier?: string;
  status: string;
  familyName: string;
  accessVisibility?: string;
};

const { Title, Paragraph } = Typography;

export default function ProductsPage() {
  const router = useRouter();
  const [catalogs, setCatalogs] = useState<Catalog[]>([]);
  const [families, setFamilies] = useState<Family[]>([]);
  const [catalogId, setCatalogId] = useState("");
  const [familyId, setFamilyId] = useState("");
  const [productName, setProductName] = useState("");
  const [items, setItems] = useState<Product[]>([]);
  const [q, setQ] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    api<Catalog[]>("/api/v1/catalogs").then((list) => {
      setCatalogs(list);
      if (list[0]) setCatalogId(list[0].id);
    }).catch((err) => setMessage(err.message));
  }, []);

  useEffect(() => {
    if (!catalogId) return;
    api<Family[]>(`/api/v1/catalogs/${catalogId}/families`).then((list) => {
      setFamilies(list);
      if (list[0]) setFamilyId(list[0].id);
    }).catch(() => setFamilies([]));
    api<{ items: Product[] }>(`/api/v1/catalogs/${catalogId}/products?includeDrafts=true&q=${encodeURIComponent(q)}`)
      .then((result) => setItems(result.items))
      .catch((err) => setMessage(err.message));
  }, [catalogId, q]);

  async function createProduct(event: FormEvent) {
    event.preventDefault();
    setMessage("");
    const product = await api<{ id: string }>(`/api/v1/families/${familyId}/products`, {
      method: "POST",
      body: JSON.stringify({ name: productName }),
    });
    router.push(`/products/${product.id}`);
  }

  return (
    <>
      <Space orientation="vertical" size={16} style={{ width: "100%" }}>
        <div>
          <Title level={2} style={{ marginBottom: 4, fontFamily: "Sora, sans-serif" }}>Products</Title>
          <Paragraph type="secondary" style={{ marginBottom: 0 }}>
            Create products, edit drafts, and control per-SKU API access.
          </Paragraph>
        </div>
        {message ? <Alert type="error" showIcon message={message} /> : null}
        <Card>
          <form onSubmit={createProduct}>
            <Space wrap align="center" size={12}>
              <Select
                size="middle"
                value={catalogId || undefined}
                onChange={setCatalogId}
                style={{ width: 220 }}
                options={catalogs.map((catalog) => ({ value: catalog.id, label: catalog.name }))}
                placeholder="Catalog"
              />
              <Select
                size="middle"
                value={familyId || undefined}
                onChange={setFamilyId}
                style={{ width: 220 }}
                options={families.map((family) => ({ value: family.id, label: family.name }))}
                placeholder="Family"
              />
              <Input
                size="middle"
                placeholder="New product name"
                value={productName}
                onChange={(event) => setProductName(event.target.value)}
                style={{ width: 220 }}
                required
              />
              <Button type="primary" htmlType="submit" size="middle" icon={<PlusOutlined />}>
                Create product
              </Button>
            </Space>
          </form>
        </Card>
        <Card>
          <Input
            allowClear
            prefix={<SearchOutlined />}
            placeholder="Search products"
            value={q}
            onChange={(event) => setQ(event.target.value)}
            style={{ maxWidth: 360, marginBottom: 16 }}
          />
          <Table
            rowKey="id"
            dataSource={items}
            pagination={{ pageSize: 10 }}
            columns={[
              { title: "Name", dataIndex: "name" },
              { title: "Identifier", dataIndex: "primaryIdentifier" },
              { title: "Family", dataIndex: "familyName" },
              {
                title: "Status",
                dataIndex: "status",
                render: (value: string) => <Tag color={value === "published" ? "cyan" : "gold"}>{value}</Tag>,
              },
              {
                title: "API access",
                dataIndex: "accessVisibility",
                render: (value?: string) => <Tag>{value ?? "public"}</Tag>,
              },
              {
                title: "",
                key: "edit",
                render: (_, record) => (
                  <Link href={`/products/${record.id}`} style={{ color: "#0f6e8c" }}>
                    <Button type="link" icon={<EditOutlined />} style={{ color: "#0f6e8c", paddingInline: 0 }}>
                      Edit
                    </Button>
                  </Link>
                ),
              },
            ]}
          />
        </Card>
      </Space>
  </>
  );
}
