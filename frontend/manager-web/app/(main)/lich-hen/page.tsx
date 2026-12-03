import { Suspense } from "react";
import { AppointmentsLoading, AppointmentsScreen } from "@/features/appointments/screens/appointments-screen";

export const metadata = { title: "Lịch hẹn" };

// SessionGate chỉ hiển thị màn này sau khi xác minh phiên trong trình duyệt.
export const instant = false;

export default function Page() {
  return (
    <div className="flex min-w-0 flex-col gap-5">
      <h1>Lịch hẹn</h1>
      <Suspense fallback={<AppointmentsLoading />}>
        <AppointmentsScreen />
      </Suspense>
    </div>
  );
}
