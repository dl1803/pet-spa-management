"use client";

import { Suspense } from "react";
import { ForbiddenState } from "@/components/feedback/forbidden-state";
import { ReceptionAppointmentDetailScreen } from "@/features/reception-appointments/screens/reception-appointment-detail-screen";
import { SpaAppointmentDetailScreen } from "@/features/spa-appointments/screens/spa-appointment-detail-screen";
import { useSession } from "@/lib/auth/session-context";

export function AppointmentDetailByRole() {
  const { staffRole } = useSession();
  if (staffRole !== "Receptionist" && staffRole !== "SpaStaff") return <ForbiddenState />;

  return (
    <Suspense fallback={null}>
      {staffRole === "Receptionist" ? <ReceptionAppointmentDetailScreen /> : <SpaAppointmentDetailScreen />}
    </Suspense>
  );
}
