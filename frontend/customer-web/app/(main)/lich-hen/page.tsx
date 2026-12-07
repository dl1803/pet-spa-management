import { Suspense } from "react";
import { AppointmentsScreen } from "@/features/appointments/screens/appointments-screen";

export const metadata = { title: "Lịch hẹn của tôi" };

export default function Page() {
  return (
    <Suspense fallback={null}>
      <AppointmentsScreen />
    </Suspense>
  );
}

