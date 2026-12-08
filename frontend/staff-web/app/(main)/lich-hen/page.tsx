import { Suspense } from "react";
import { AppointmentsByRole } from "./appointments-by-role";

export const metadata = { title: "Lịch hẹn" };

export default function Page() {
  return (
    <Suspense fallback={null}>
      <AppointmentsByRole />
    </Suspense>
  );
}

