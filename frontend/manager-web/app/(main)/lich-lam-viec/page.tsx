import { Suspense } from "react";
import { WorkShiftsScreen } from "@/features/work-shifts/work-shifts-screen";

export const metadata = { title: "Lịch làm việc" };

export default function Page() {
  return <Suspense fallback={<p>Đang tải lịch làm việc…</p>}><WorkShiftsScreen /></Suspense>;
}
