"use client";

import { AntdRegistry } from "@ant-design/nextjs-registry";
import { App, ConfigProvider, theme } from "antd";
import type { ReactNode } from "react";

const atlasTheme = {
  token: {
    colorPrimary: "#0f6e8c",
    colorInfo: "#0f6e8c",
    colorLink: "#0f6e8c",
    colorBgLayout: "#edf2f5",
    colorText: "#132839",
    colorTextSecondary: "#5b7080",
    controlHeight: 36,
    borderRadius: 10,
    fontFamily: '"IBM Plex Sans", "Segoe UI", sans-serif',
    fontFamilyCode: '"IBM Plex Sans", monospace',
  },
  components: {
    Layout: {
      siderBg: "#0d2230",
      headerBg: "#0d2230",
      triggerBg: "#12384a",
    },
    Menu: {
      darkItemBg: "transparent",
      darkSubMenuItemBg: "transparent",
      darkItemSelectedBg: "rgba(255,255,255,0.12)",
      darkItemHoverBg: "rgba(255,255,255,0.08)",
    },
    Button: {
      primaryShadow: "none",
    },
  },
  algorithm: theme.defaultAlgorithm,
};

export function AntdProvider({ children }: { children: ReactNode }) {
  return (
    <AntdRegistry>
      <ConfigProvider theme={atlasTheme}>
        <App>{children}</App>
      </ConfigProvider>
    </AntdRegistry>
  );
}
