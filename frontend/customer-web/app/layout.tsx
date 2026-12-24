import type { Metadata } from "next";
import { Icon } from "@/components/icons";
import { STORE_ADDRESS, STORE_EMAIL, STORE_HOTLINE, STORE_HOURS } from "@/lib/store-info";
import { Providers } from "./providers";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Spa thú cưng", template: "%s | Spa thú cưng" },
  description: "Chăm sóc và lưu trú cho chó, mèo, thỏ, chuột lang",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="vi" className="h-full antialiased">
      <body className="flex min-h-full flex-col font-sans">
        <Providers>{children}</Providers>
        <footer aria-label="Thông tin cửa hàng" className="mt-auto border-t border-line px-4 py-3 text-sm text-muted">
          <address className="mx-auto flex max-w-6xl flex-col items-center gap-x-6 text-center not-italic sm:flex-row sm:flex-wrap sm:justify-center">
            <a
              href={`tel:${STORE_HOTLINE.replace(/\s/g, "")}`}
              className="inline-flex min-h-11 items-center gap-2 rounded-md text-lagoon hover:underline"
            >
              <Icon name="phone" />
              Hotline <span className="font-semibold">{STORE_HOTLINE}</span>
            </a>
            <a
              href={`mailto:${STORE_EMAIL}`}
              className="inline-flex min-h-11 items-center gap-2 rounded-md text-lagoon hover:underline"
            >
              <Icon name="mail" />
              {STORE_EMAIL}
            </a>
            <span className="py-1">Giờ mở cửa: {STORE_HOURS}</span>
            <span className="w-full text-balance py-1">Địa chỉ: {STORE_ADDRESS}</span>
          </address>
        </footer>
      </body>
    </html>
  );
}
