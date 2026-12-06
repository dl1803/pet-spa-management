import type { Metadata } from "next";
import { Suspense } from "react";
import { WorkShiftsScreen } from "@/features/work-shifts/work-shifts-screen";

export const metadata: Metadata = { title: "Lịch làm việc" };

export default function Page() {
  return <Suspense fallback={<p role="status">Đang tải lịch làm việc…</p>}><WorkShiftsScreen /></Suspense>;
}
