import { skipToken, useQuery } from "@tanstack/react-query";
import { listAppointmentPayments } from "@/lib/api/endpoints/payments";
import { appointmentKeys } from "@/lib/queries/appointments";

// GET /appointments/{appointmentId}/payments; appointmentId là null, undefined hoặc rỗng thì không tải.
export function useAppointmentPayments(appointmentId: string | null | undefined) {
  const isValidId = typeof appointmentId === "string" && appointmentId.trim().length > 0;
  return useQuery({
    queryKey: appointmentKeys.payments(appointmentId ?? ""),
    queryFn: isValidId ? () => listAppointmentPayments(appointmentId) : skipToken,
  });
}
