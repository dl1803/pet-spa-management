import type { Metadata } from "next";
import { Suspense } from "react";
import { ConfigScreen } from "@/features/config/config-screen";

export const metadata: Metadata = { title: "Cấu hình hệ thống" };

export default function Page() {
  return <Suspense fallback={<p role="status">Đang tải cấu hình…</p>}><ConfigScreen /></Suspense>;
}
