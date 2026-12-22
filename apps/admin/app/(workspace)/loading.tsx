"use client";

import { Card, Skeleton, Space } from "antd";

export default function WorkspaceLoading() {
  return (
    <Space orientation="vertical" size={16} style={{ width: "100%" }}>
      <Skeleton active title={{ width: 260 }} paragraph={{ rows: 1, width: 420 }} />
      <Card>
        <Skeleton active paragraph={{ rows: 2 }} />
      </Card>
      <Card>
        <Skeleton active paragraph={{ rows: 6 }} />
      </Card>
    </Space>
  );
}
