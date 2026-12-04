import { Suspense } from "react";
import { ConfigScreen } from "@/features/config/config-screen";

export const metadata = { title: "Cấu hình hệ thống" };

export default function Page() {
  return <Suspense fallback={<p>Đang tải cấu hình…</p>}><ConfigScreen /></Suspense>;
}
