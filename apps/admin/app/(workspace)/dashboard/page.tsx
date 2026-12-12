"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Card, Col, Row, Space, Statistic, Typography } from "antd";
import {
  AppstoreOutlined,
  CheckCircleOutlined,
  EditOutlined,
  ExportOutlined,
  FileSearchOutlined,
  KeyOutlined,
  ShoppingOutlined,
} from "@ant-design/icons";
import { api } from "../../api";

const { Title, Paragraph, Text } = Typography;

const accent = "#0f6e8c";

const stats = [
  { key: "products", title: "Products", icon: <ShoppingOutlined /> },
  { key: "published", title: "Published", icon: <CheckCircleOutlined /> },
  { key: "drafts", title: "Drafts", icon: <EditOutlined /> },
  { key: "review", title: "In review", icon: <FileSearchOutlined /> },
] as const;

const actions = [
  {
    href: "/catalogs",
    external: false,
    icon: <AppstoreOutlined />,
    title: "Catalogs",
    description: "Structure, visibility, publication",
  },
  {
    href: "/products",
    external: false,
    icon: <ShoppingOutlined />,
    title: "Products",
    description: "Drafts and API access per SKU",
  },
  {
    href: "/tokens",
    external: false,
    icon: <KeyOutlined />,
    title: "API tokens",
    description: "Partner integrations",
  },
  {
    href: "http://localhost:3000/c/northline",
    external: true,
    icon: <ExportOutlined />,
    title: "Public catalog",
    description: "Open buyer experience",
  },
] as const;

export default function DashboardPage() {
  const [data, setData] = useState<{ drafts: number; published: number; review: number; products: number } | null>(null);

  useEffect(() => {
    api<typeof data>("/api/v1/dashboard").then(setData).catch(() => undefined);
  }, []);

  return (
    <>
      <Space orientation="vertical" size={20} style={{ width: "100%" }}>
        <div>
          <Title level={2} style={{ marginBottom: 4, fontFamily: "Sora, sans-serif" }}>Dashboard</Title>
          <Paragraph type="secondary" style={{ marginBottom: 0, maxWidth: 560 }}>
            Publish industrial product data, control API access, and keep catalogs ready for buyers.
          </Paragraph>
        </div>

        <Row gutter={[16, 16]}>
          {stats.map((stat) => (
            <Col key={stat.key} xs={12} md={6} style={{ display: "flex" }}>
              <Card style={{ width: "100%", minHeight: 118 }} styles={{ body: { height: "100%" } }}>
                <Statistic
                  title={<span style={{ color: accent }}>{stat.title}</span>}
                  value={data?.[stat.key] ?? "—"}
                  prefix={<span style={{ color: accent }}>{stat.icon}</span>}
                  styles={{ content: { color: accent } }}
                />
              </Card>
            </Col>
          ))}
        </Row>

        <Row gutter={[16, 16]} align="stretch">
          {actions.map((action) => {
            const card = (
              <Card
                hoverable
                style={{ width: "100%", height: "100%", minHeight: 112 }}
                styles={{ body: { height: "100%", display: "flex", alignItems: "center" } }}
              >
                <Space size={12} align="start" style={{ width: "100%" }}>
                  <span style={{ fontSize: 20, color: accent, lineHeight: 1 }}>{action.icon}</span>
                  <div>
                    <Text strong style={{ color: accent, display: "block" }}>{action.title}</Text>
                    <Text type="secondary">{action.description}</Text>
                  </div>
                </Space>
              </Card>
            );

            return (
              <Col key={action.href} xs={24} md={12} lg={6} style={{ display: "flex" }}>
                {action.external ? (
                  <a href={action.href} target="_blank" rel="noreferrer" style={{ display: "flex", width: "100%", color: "inherit" }}>
                    {card}
                  </a>
                ) : (
                  <Link href={action.href} style={{ display: "flex", width: "100%", color: "inherit" }}>
                    {card}
                  </Link>
                )}
              </Col>
            );
          })}
        </Row>
      </Space>
    </>
  );
}
