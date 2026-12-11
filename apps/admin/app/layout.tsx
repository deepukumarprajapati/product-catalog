import "./globals.css";
import type { ReactNode } from "react";

export const metadata = {
  title: "Atlas Catalog Admin",
  description: "Catalog administration for Atlas Catalog",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
