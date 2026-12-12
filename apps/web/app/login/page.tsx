"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Alert, Button, Card, Form, Input, Typography } from "antd";
import { LockOutlined, MailOutlined, UserOutlined } from "@ant-design/icons";
import { api } from "../api";

const { Title, Paragraph } = Typography;

type LoginValues = { email: string; password: string };

function destination() {
  const next = new URLSearchParams(window.location.search).get("next");
  if (next && next.startsWith("/") && !next.startsWith("//")) return next;
  return "/c/northline";
}

export default function LoginPage() {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (sessionStorage.getItem("atlas_access")) router.replace(destination());
  }, [router]);

  async function onFinish(values: LoginValues) {
    setBusy(true);
    setMessage("");
    try {
      const result = await api<{ accessToken: string; user: { displayName: string; email: string } }>("/api/v1/auth/login", {
        method: "POST",
        body: JSON.stringify({ email: values.email, password: values.password, tenantSlug: "northline" }),
      });
      sessionStorage.setItem("atlas_access", result.accessToken);
      sessionStorage.setItem("atlas_user", result.user.displayName || result.user.email);
      router.replace(destination());
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Sign in failed.");
      setBusy(false);
    }
  }

  return (
    <div className="auth-shell">
      <Card className="auth-card" styles={{ body: { padding: 28 } }}>
        <Typography.Text type="secondary"><UserOutlined /> Customer access</Typography.Text>
        <Title level={2} style={{ marginTop: 8, fontFamily: "Sora, sans-serif" }}>Sign in</Title>
        <Paragraph type="secondary">Open the published catalog with your company account.</Paragraph>
        <Form
          layout="vertical"
          requiredMark={false}
          initialValues={{ email: "customer@northline.example", password: "Northline-Demo-12" }}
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
          {message ? <Alert type="error" showIcon message={message} style={{ marginTop: 12 }} /> : null}
        </Form>
        <Paragraph style={{ marginTop: 18, marginBottom: 0 }}>
          <Link href="/c/northline">Continue as visitor</Link>
        </Paragraph>
      </Card>
    </div>
  );
}
