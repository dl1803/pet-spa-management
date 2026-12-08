import { checkInHotelAppointment, getAppointment } from "@/lib/api/endpoints/appointments";
import { getAssignedCage } from "@/lib/api/endpoints/cages";
import { listAppointmentPayments } from "@/lib/api/endpoints/payments";
import { getPet } from "@/lib/api/endpoints/pets";
import { buildStayCharge, getHotelCheckInGate, type CheckInData } from "./check-in";

export class HotelHandoffBlocked extends Error {}

export async function confirmHotelHandoff(displayed: CheckInData) {
  const displayedGate = getHotelCheckInGate(displayed);
  if (!displayedGate.ready) throw new HotelHandoffBlocked(displayedGate.reason);

  const appointment = await getAppointment(displayed.appointment.appointmentId);
  const changedMessage = "Lịch hoặc chuồng đã thay đổi. Vui lòng kiểm tra lại trước khi tiếp nhận.";
  if (appointment.cageId !== displayed.cage?.cageId || appointment.petId !== displayed.pet.petId ||
      appointment.sizeGroup !== displayed.appointment.sizeGroup || !appointment.cageId) {
    throw new HotelHandoffBlocked(changedMessage);
  }
  const [pet, cage, payments] = await Promise.all([
    getPet(appointment.petId),
    getAssignedCage(appointment.cageId),
    listAppointmentPayments(appointment.appointmentId),
  ]);
  const gate = getHotelCheckInGate({ appointment, pet, cage, stay: buildStayCharge(payments, null) });
  if (!gate.ready) throw new HotelHandoffBlocked(gate.reason);
  if (cage?.code !== displayed.cage?.code) throw new HotelHandoffBlocked(changedMessage);
  return checkInHotelAppointment(appointment.appointmentId);
}
