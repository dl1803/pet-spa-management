import { Suspense } from "react";
import { AppointmentsLoading, AppointmentsScreen } from "@/features/appointments/screens/appointments-screen";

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
