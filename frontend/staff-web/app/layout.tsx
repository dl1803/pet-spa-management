import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Be_Vietnam_Pro, Lora } from "next/font/google";
import { Providers } from "./providers";
import "./globals.css";

const beVietnamPro = Be_Vietnam_Pro({
  variable: "--font-be-vietnam-pro",
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const lora = Lora({
  variable: "--font-lora",
  subsets: ["latin", "vietnamese"],
  weight: "600",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "Web Nhân viên | Spa thú cưng", template: "%s | Web Nhân viên | Spa thú cưng" },
  description: "Ứng dụng dành cho lễ tân và nhân viên spa.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="vi"
      className={`${beVietnamPro.variable} ${lora.variable} h-full antialiased`}
    >
      <body className="min-h-full font-sans">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
