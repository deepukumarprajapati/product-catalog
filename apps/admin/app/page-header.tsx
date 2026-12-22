"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { Breadcrumb, Flex, Typography } from "antd";

const { Title, Paragraph } = Typography;

type Crumb = { label: string; href?: string };

export function PageHeader({
  title,
  description,
  crumbs,
  extra,
  tags,
}: {
  title: ReactNode;
  description?: ReactNode;
  crumbs?: Crumb[];
  extra?: ReactNode;
  tags?: ReactNode;
}) {
  return (
    <div className="page-header">
      {crumbs?.length ? (
        <Breadcrumb
          style={{ marginBottom: 8 }}
          items={crumbs.map((crumb) => ({
            title: crumb.href ? <Link href={crumb.href}>{crumb.label}</Link> : crumb.label,
          }))}
        />
      ) : null}
      <Flex justify="space-between" align="flex-start" gap={16} wrap>
        <div style={{ minWidth: 0 }}>
          <Flex align="center" gap={10} wrap>
            <Title level={2} style={{ margin: 0, fontFamily: "Sora, sans-serif" }}>
              {title}
            </Title>
            {tags}
          </Flex>
          {description ? (
            <Paragraph type="secondary" style={{ margin: "6px 0 0", maxWidth: 640 }}>
              {description}
            </Paragraph>
          ) : null}
        </div>
        {extra ? <Flex gap={8} wrap>{extra}</Flex> : null}
      </Flex>
    </div>
  );
}
