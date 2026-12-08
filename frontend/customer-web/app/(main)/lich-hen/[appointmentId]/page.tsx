import { Suspense } from "react";
import { AppointmentDetailScreen } from "@/features/appointments/screens/appointment-detail-screen";

export const metadata = { title: "Chi tiết lịch hẹn" };

// SessionGate chỉ hiển thị màn này sau khi xác minh phiên trong trình duyệt.
export const instant = false;

export default function AppointmentDetailPage() {
  return (
    <Suspense fallback={null}>
      <AppointmentDetailScreen />
    </Suspense>
  );
}

