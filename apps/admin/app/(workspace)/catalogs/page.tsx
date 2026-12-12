"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { Alert, Button, Card, Input, Select, Space, Table, Tag, Typography, message } from "antd";
import { PlusOutlined, FolderOpenOutlined } from "@ant-design/icons";
import { api } from "../../api";

type Catalog = { id: string; name: string; slug: string; status: string; visibility: string };

const VISIBILITY_OPTIONS = [
  { value: "public", label: "Public (no login)" },
  { value: "authenticated", label: "Authenticated" },
  { value: "customer_group", label: "Customer group" },
];

const { Title, Paragraph } = Typography;

export default function CatalogsPage() {
  const [items, setItems] = useState<Catalog[]>([]);
  const [name, setName] = useState("");
  const [visibility, setVisibility] = useState("public");
  const [error, setError] = useState("");

  async function load() {
    setItems(await api<Catalog[]>("/api/v1/catalogs"));
  }

  useEffect(() => {
    load().catch((err) => setError(err.message));
  }, []);

  async function create(event: FormEvent) {
    event.preventDefault();
    setError("");
    await api("/api/v1/catalogs", { method: "POST", body: JSON.stringify({ name, visibility }) });
    setName("");
    setVisibility("public");
    message.success("Catalog created.");
    await load();
  }

  async function changeVisibility(id: string, next: string) {
    setError("");
    await api(`/api/v1/catalogs/${id}`, { method: "PATCH", body: JSON.stringify({ visibility: next }) });
    message.success(`Visibility set to ${next}.`);
    await load();
  }

  return (
    <>
      <Space orientation="vertical" size={16} style={{ width: "100%" }}>
        <div>
          <Title level={2} style={{ marginBottom: 4, fontFamily: "Sora, sans-serif" }}>Catalogs</Title>
          <Paragraph type="secondary" style={{ marginBottom: 0 }}>
            Create catalogs and set who can read them over the public API.
          </Paragraph>
        </div>
        {error ? <Alert type="error" showIcon message={error} /> : null}
        <Card>
          <form onSubmit={create}>
            <Space wrap align="center" size={12}>
              <Input
                size="middle"
                placeholder="Catalog name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                style={{ width: 240 }}
                required
              />
              <Select
                size="middle"
                value={visibility}
                onChange={setVisibility}
                options={VISIBILITY_OPTIONS}
                style={{ width: 220 }}
              />
              <Button type="primary" htmlType="submit" size="middle" icon={<PlusOutlined />}>
                Create catalog
              </Button>
            </Space>
          </form>
        </Card>
        <Card>
          <Table
            rowKey="id"
            dataSource={items}
            pagination={false}
            columns={[
              { title: "Name", dataIndex: "name" },
              { title: "Slug", dataIndex: "slug" },
              {
                title: "Status",
                dataIndex: "status",
                render: (value: string) => <Tag color={value === "published" ? "cyan" : "default"}>{value}</Tag>,
              },
              {
                title: "API / catalog access",
                dataIndex: "visibility",
                render: (value: string, record) => (
                  <Select
                    value={value}
                    options={VISIBILITY_OPTIONS}
                    style={{ minWidth: 200 }}
                    onChange={(next) => changeVisibility(record.id, next).catch((err) => setError(err.message))}
                  />
                ),
              },
              {
                title: "",
                key: "open",
                render: (_, record) => (
                  <Link href={`/catalogs/${record.id}`} style={{ color: "#0f6e8c" }}>
                    <Button type="link" icon={<FolderOpenOutlined />} style={{ color: "#0f6e8c", paddingInline: 0 }}>
                      Open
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
