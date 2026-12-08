import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Providers } from "./providers";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Web Quản lý | Spa thú cưng", template: "%s | Web Quản lý | Spa thú cưng" },
  description: "Ứng dụng quản lý dịch vụ Spa & Lưu trú thú cưng.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="vi"
      className="h-full antialiased"
    >
      <body className="min-h-full font-sans">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
