"use client";

import type { ReactNode } from "react";
import { Shell } from "../shell";

export default function WorkspaceLayout({ children }: { children: ReactNode }) {
  return <Shell>{children}</Shell>;
}
