import { Suspense } from "react";
import { PendingScreenFallback } from "@/features/pending/components/pending-screen-fallback";
import { PendingScreen } from "@/features/pending/screens/pending-screen";

export const metadata = { title: "Chờ xác nhận" };

// SessionGate chỉ hiển thị màn này sau khi xác minh phiên trong trình duyệt.
export const instant = false;

export default function Page() {
  return (
    <Suspense fallback={<PendingScreenFallback />}>
      <PendingScreen />
    </Suspense>
  );
}
