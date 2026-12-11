import "./globals.css";
import type { ReactNode } from "react";

export const metadata = {
  title: "Northline Product Catalog",
  description: "Atlas Catalog public product catalog",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
