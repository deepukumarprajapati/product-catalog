"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Alert, Button, Card, Form, Input, Space, Typography } from "antd";
import { LockOutlined, MailOutlined, SafetyCertificateOutlined } from "@ant-design/icons";
import { api } from "../api";

const { Title, Paragraph, Text } = Typography;

type LoginValues = { email: string; password: string };

export default function LoginPage() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function onFinish(values: LoginValues) {
    setError("");
    setBusy(true);
    try {
      const result = await api<{ accessToken: string }>("/api/v1/auth/login", {
        method: "POST",
        body: JSON.stringify({ email: values.email, password: values.password, tenantSlug: "northline" }),
      });
      sessionStorage.setItem("atlas_access", result.accessToken);
      router.replace("/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign in failed.");
      setBusy(false);
    }
  }

  return (
    <div className="login-wrap">
      <Card style={{ width: "min(440px, 92vw)", borderRadius: 22 }} styles={{ body: { padding: 28 } }}>
        <Space orientation="vertical" size={4} style={{ marginBottom: 16 }}>
          <Text type="secondary"><SafetyCertificateOutlined /> Admin workspace</Text>
          <Title level={2} style={{ margin: 0, fontFamily: "Sora, sans-serif" }}>Atlas Catalog</Title>
          <Paragraph type="secondary" style={{ marginBottom: 0 }}>
            Sign in to publish catalogs, schemas, and product data.
          </Paragraph>
        </Space>
        {error ? <Alert type="error" showIcon message={error} style={{ marginBottom: 16 }} /> : null}
        <Form
          layout="vertical"
          requiredMark={false}
          initialValues={{ email: "admin@northline.example", password: "Northline-Demo-12" }}
          onFinish={onFinish}
        >
          <Form.Item name="email" label="Email" rules={[{ required: true, message: "Email is required" }]}>
            <Input size="large" prefix={<MailOutlined />} autoComplete="username" />
          </Form.Item>
          <Form.Item name="password" label="Password" rules={[{ required: true, message: "Password is required" }]}>
            <Input.Password size="large" prefix={<LockOutlined />} autoComplete="current-password" />
          </Form.Item>
          <Button type="primary" htmlType="submit" size="large" block loading={busy}>
            Sign in
          </Button>
        </Form>
      </Card>
    </div>
  );
}
