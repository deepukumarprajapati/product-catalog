"use client";

import { AntdRegistry } from "@ant-design/nextjs-registry";
import { App, ConfigProvider } from "antd";
import type { ReactNode } from "react";

const catalogTheme = {
  token: {
    colorPrimary: "#0f6e8c",
    colorInfo: "#0f6e8c",
    colorLink: "#0a4f66",
    borderRadius: 10,
    fontFamily: '"IBM Plex Sans", "Segoe UI", sans-serif',
  },
};

export function AntdProvider({ children }: { children: ReactNode }) {
  return (
    <AntdRegistry>
      <ConfigProvider theme={catalogTheme}>
        <App>{children}</App>
      </ConfigProvider>
    </AntdRegistry>
  );
}
