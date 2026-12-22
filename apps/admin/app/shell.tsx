"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Avatar, Button, Dropdown, Flex, Layout, Menu, Spin, Tooltip, Typography, theme } from "antd";
import {
  AppstoreOutlined,
  AuditOutlined,
  CloudUploadOutlined,
  DashboardOutlined,
  ExportOutlined,
  KeyOutlined,
  LogoutOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  SettingOutlined,
  ShoppingOutlined,
  TeamOutlined,
  UserOutlined,
} from "@ant-design/icons";
import { api } from "./api";

const { Sider, Content, Header } = Layout;
const { Text } = Typography;

const navGroups = [
  {
    key: "catalog",
    label: "Catalog",
    children: [
      { key: "/dashboard", icon: <DashboardOutlined />, label: "Dashboard" },
      { key: "/catalogs", icon: <AppstoreOutlined />, label: "Catalogs" },
      { key: "/products", icon: <ShoppingOutlined />, label: "Products" },
      { key: "/media", icon: <CloudUploadOutlined />, label: "Media" },
    ],
  },
  {
    key: "admin",
    label: "Administration",
    children: [
      { key: "/users", icon: <TeamOutlined />, label: "Users" },
      { key: "/tokens", icon: <KeyOutlined />, label: "API tokens" },
      { key: "/audit", icon: <AuditOutlined />, label: "Audit log" },
      { key: "/settings", icon: <SettingOutlined />, label: "Settings" },
    ],
  },
];

const navItems = navGroups.flatMap((group) => group.children);
const sectionLabels: Record<string, string> = { "/families": "Catalogs" };
const warmRoutes = navItems.map((item) => item.key);

type Me = { displayName?: string; email?: string };

let cachedMe: Me | null = null;
let warmed = false;

function warmUpRoutes(router: ReturnType<typeof useRouter>) {
  if (warmed) return;
  warmed = true;
  for (const route of warmRoutes) router.prefetch(route);
  if (process.env.NODE_ENV !== "development") return;
  // Dev compiles each route on first request; request them in the background so clicks are instant.
  const queue = [...warmRoutes, "/catalogs/_", "/families/_", "/products/_"];
  const next = () => {
    const route = queue.shift();
    if (!route) return;
    fetch(route, { credentials: "include" }).catch(() => undefined).finally(() => setTimeout(next, 50));
  };
  setTimeout(next, 800);
}

export function Shell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { token } = theme.useToken();
  const [ready, setReady] = useState(() => cachedMe !== null);
  const [me, setMe] = useState<Me | null>(cachedMe);
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    api<Me>("/api/v1/auth/me")
      .then((result) => {
        if (cancelled) return;
        cachedMe = result;
        setMe(result);
        setReady(true);
        warmUpRoutes(router);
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
    if (match) return match;
    const alias = Object.entries(sectionLabels).find(([prefix]) => pathname.startsWith(prefix));
    return navItems.find((item) => item.label === alias?.[1]) ?? navItems[0];
  }, [pathname]);

  async function signOut() {
    await api("/api/v1/auth/logout", { method: "POST" }).catch(() => undefined);
    sessionStorage.removeItem("atlas_access");
    cachedMe = null;
    router.replace("/login");
  }

  if (!ready) {
    return (
      <div style={{ minHeight: "100vh", display: "grid", placeItems: "center" }}>
        <Spin size="large" description="Loading workspace…" />
      </div>
    );
  }

  const name = me?.displayName || "Workspace";

  return (
    <Layout style={{ minHeight: "100vh" }}>
      <Sider
        className="atlas-sider"
        collapsible
        collapsed={collapsed}
        onCollapse={setCollapsed}
        trigger={null}
        breakpoint="lg"
        collapsedWidth={72}
        width={240}
        style={{ position: "sticky", top: 0, height: "100vh", overflow: "auto" }}
      >
        <Link href="/dashboard" className="atlas-brand">
          <span className="atlas-brand-mark">A</span>
          {!collapsed ? (
            <span className="atlas-brand-text">
              Atlas Catalog
              <small>Admin workspace</small>
            </span>
          ) : null}
        </Link>
        <Menu
          theme="dark"
          mode="inline"
          selectedKeys={[selected.key]}
          items={navGroups.map((group) => ({
            type: "group" as const,
            key: group.key,
            label: collapsed ? null : group.label,
            children: group.children.map((item) => ({
              key: item.key,
              icon: item.icon,
              label: <Link href={item.key}>{item.label}</Link>,
            })),
          }))}
          style={{ borderInlineEnd: 0, background: "transparent" }}
        />
      </Sider>
      <Layout>
        <Header className="atlas-header" style={{ background: token.colorBgContainer }}>
          <Flex align="center" gap={12}>
            <Button
              type="text"
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              icon={collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
              onClick={() => setCollapsed((value) => !value)}
            />
            <Text strong style={{ fontSize: 15 }}>{selected.label}</Text>
          </Flex>
          <Flex align="center" gap={8}>
            <Tooltip title="Open the public catalog">
              <Button icon={<ExportOutlined />} href="http://localhost:3000/c/northline" target="_blank">
                Public catalog
              </Button>
            </Tooltip>
            <Dropdown
              trigger={["click"]}
              menu={{
                items: [
                  { key: "who", label: <Text type="secondary">{me?.email ?? name}</Text>, disabled: true },
                  { type: "divider" },
                  { key: "settings", icon: <SettingOutlined />, label: <Link href="/settings">Settings</Link> },
                  { key: "logout", icon: <LogoutOutlined />, label: "Sign out", danger: true, onClick: () => void signOut() },
                ],
              }}
            >
              <Button type="text" style={{ height: 40 }}>
                <Flex align="center" gap={8}>
                  <Avatar size="small" icon={<UserOutlined />} style={{ background: token.colorPrimary }} />
                  <span>{name}</span>
                </Flex>
              </Button>
            </Dropdown>
          </Flex>
        </Header>
        <Content className="atlas-content">
          <div className="atlas-content-inner">{children}</div>
        </Content>
      </Layout>
    </Layout>
  );
}
