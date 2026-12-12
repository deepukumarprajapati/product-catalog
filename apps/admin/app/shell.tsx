"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Avatar, Button, Layout, Menu, Spin, Typography, theme } from "antd";
import {
  AppstoreOutlined,
  AuditOutlined,
  CloudUploadOutlined,
  DashboardOutlined,
  KeyOutlined,
  LogoutOutlined,
  SettingOutlined,
  ShoppingOutlined,
  TeamOutlined,
  UserOutlined,
} from "@ant-design/icons";
import { api } from "./api";

const { Sider, Content } = Layout;
const { Text } = Typography;

const navItems = [
  { key: "/dashboard", icon: <DashboardOutlined />, label: "Dashboard" },
  { key: "/catalogs", icon: <AppstoreOutlined />, label: "Catalogs" },
  { key: "/products", icon: <ShoppingOutlined />, label: "Products" },
  { key: "/media", icon: <CloudUploadOutlined />, label: "Media" },
  { key: "/users", icon: <TeamOutlined />, label: "Users" },
  { key: "/tokens", icon: <KeyOutlined />, label: "Tokens" },
  { key: "/audit", icon: <AuditOutlined />, label: "Audit" },
  { key: "/settings", icon: <SettingOutlined />, label: "Settings" },
];

type Me = { displayName?: string };

let cachedMe: Me | null = null;

export function Shell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { token } = theme.useToken();
  const [ready, setReady] = useState(() => cachedMe !== null);
  const [name, setName] = useState(() => cachedMe?.displayName ?? "");

  useEffect(() => {
    let cancelled = false;
    api<Me>("/api/v1/auth/me")
      .then((me) => {
        if (cancelled) return;
        cachedMe = me;
        setName(me.displayName ?? "");
        setReady(true);
      })
      .catch(() => {
        if (cancelled) return;
        cachedMe = null;
        router.replace("/login");
      });
    return () => {
      cancelled = true;
    };
  }, [router]);

  const selected = useMemo(() => {
    const match = navItems.find((item) => pathname.startsWith(item.key));
    return match ? [match.key] : ["/dashboard"];
  }, [pathname]);

  if (!ready) {
    return (
      <div style={{ minHeight: "100vh", display: "grid", placeItems: "center" }}>
        <Spin size="large" description="Loading workspace…" />
      </div>
    );
  }

  return (
    <Layout style={{ minHeight: "100vh" }}>
      <Sider
        breakpoint="lg"
        collapsedWidth={72}
        width={250}
        style={{ position: "sticky", top: 0, height: "100vh", display: "flex", flexDirection: "column" }}
      >
        <div style={{ padding: "20px 16px 8px" }}>
          <Text strong style={{ color: "#fff", fontSize: 18, fontFamily: "Sora, sans-serif" }}>
            Atlas Catalog
          </Text>
          <div style={{ marginTop: 12, display: "flex", gap: 10, alignItems: "center", padding: "8px 10px", borderRadius: 12, background: "rgba(255,255,255,0.08)" }}>
            <Avatar size="small" icon={<UserOutlined />} style={{ background: token.colorPrimary }} />
            <Text style={{ color: "#c5d8e2", fontSize: 13 }}>{name || "Workspace"}</Text>
          </div>
        </div>
        <Menu
          theme="dark"
          mode="inline"
          selectedKeys={selected}
          items={navItems.map((item) => ({
            ...item,
            label: <Link href={item.key}>{item.label}</Link>,
          }))}
          style={{ borderInlineEnd: 0, background: "transparent", flex: 1 }}
        />
        <div style={{ padding: 16 }}>
          <Button
            block
            icon={<LogoutOutlined />}
            onClick={async () => {
              await api("/api/v1/auth/logout", { method: "POST" });
              sessionStorage.removeItem("atlas_access");
              cachedMe = null;
              router.replace("/login");
            }}
          >
            Sign out
          </Button>
        </div>
      </Sider>
      <Layout>
        <Content style={{ padding: "28px 32px 48px", maxWidth: 1200 }}>{children}</Content>
      </Layout>
    </Layout>
  );
}
