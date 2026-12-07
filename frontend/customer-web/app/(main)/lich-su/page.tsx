import { Suspense } from "react";
import { HistoryScreen } from "@/features/history/screens/history-screen";

export const metadata = { title: "Lịch sử dịch vụ" };

// SessionGate chỉ hiển thị màn này sau khi xác minh phiên trong trình duyệt.
export const instant = false;

export default function Page() {
  return (
    <Suspense fallback={null}>
      <HistoryScreen />
    </Suspense>
  );
}

