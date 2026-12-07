import { listAllAppointments } from "@/lib/api/endpoints/appointments";

export function loadCompletedSpaAppointments() {
  return listAllAppointments({ type: "Spa", status: "Completed" });
}
