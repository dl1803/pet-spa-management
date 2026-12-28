import { useState } from "react";
import { AppointmentTypeLabel } from "@/components/domain/appointment-type-label";
import { PetAvatar } from "@/components/domain/pet-avatar";
import { StatusBadge } from "@/components/domain/status-badge";
import { Icon } from "@/components/icons";
import { CostCountdown } from "@/features/appointments/components/cost-confirmation-banner";
import { describeAppointment } from "@/features/appointments/list";
import type { Appointment, Species } from "@/lib/api/types";
import { getAppointmentStart } from "@/lib/appointments";
import { formatAppointmentCode, formatDate, formatMoney, formatShortDate, formatTime } from "@/lib/format";
import { getStoreDateKey } from "@/lib/time";
import { useAppointment } from "@/lib/queries/appointments";
import { useAppointmentPayments } from "@/lib/queries/payments";

type StubTone = "spa" | "hotel" | "cancel";

const STUB_CLASS: Record<StubTone, { box: string; time: string }> = {
  spa: { box: "bg-lagoon-25", time: "text-lagoon-700" },
  hotel: { box: "bg-st-received-bg", time: "text-st-received" },
  cancel: { box: "bg-danger-50", time: "text-muted line-through decoration-1" },
};

function getStubTone(appointment: Appointment): StubTone {
  if (appointment.status === "Cancelled") return "cancel";
  return appointment.type === "Hotel" ? "hotel" : "spa";
}

function getStubText(appointment: Appointment, todayKey: string) {
  const start = getAppointmentStart(appointment);
  if (!start) return { time: "—", date: "" };
  if (appointment.type === "Hotel") {
    const end = appointment.plannedCheckOut;
    return { time: formatShortDate(start), date: end ? `đến ${formatShortDate(end)}` : "" };
  }
  return {
    time: formatTime(start),
    date: getStoreDateKey(start) === todayKey ? `Hôm nay, ${formatShortDate(start)}` : formatDate(start),
  };
}

type AppointmentTicketProps = {
  appointment: Appointment;
  petName: string;
  species: Species | null;
  todayKey: string;
};

export function AppointmentTicket({ appointment, petName, species, todayKey }: AppointmentTicketProps) {
  const [now, setNow] = useState(() => Date.now());
  const needsDetail = appointment.status !== "Cancelled" && (appointment.type === "Spa" || appointment.status === "Confirmed");
  const detail = useAppointment(needsDetail ? appointment.appointmentId : null);
  const payments = useAppointmentPayments(appointment.appointmentId, {
    enabled: appointment.status === "Completed" || (appointment.type === "Hotel" && ["Confirmed", "InStay"].includes(appointment.status)),
    isPolling: false,
  });
  const stay = appointment.type === "Hotel" && appointment.status !== "Cancelled" ? payments.data?.find((p) => p.kind === "Stay") : null;
  const description = describeAppointment(detail.data ?? appointment);
  const request = detail.data?.pendingCostConfirmation;
  const showRequest = !detail.isError && request && (request.status ?? "Pending") === "Pending" && Date.parse(request.expiresAt) > now;
  const tone = getStubTone(appointment);
  const stub = getStubText(appointment, todayKey);

  return (
    <div className="grid grid-cols-[104px_minmax(0,1fr)_auto] overflow-hidden rounded-panel border border-line bg-white max-sm:grid-cols-[84px_minmax(0,1fr)]">
      <div
        className={`relative flex flex-col items-center justify-center border-r border-line px-3 py-3.5 text-center before:absolute before:-right-[6px] before:-top-[7px] before:size-3 before:rounded-full before:border before:border-line before:bg-white before:content-[''] after:absolute after:-bottom-[9px] after:-right-2 after:size-[15px] after:rounded-full after:border after:border-line after:bg-white after:content-[''] ${STUB_CLASS[tone].box}`}
      >
        <span className={`text-xl font-bold leading-6 tabular-nums ${STUB_CLASS[tone].time}`}>{stub.time}</span>
        {stub.date && <span className="mt-0.5 text-xs leading-4 text-muted">{stub.date}</span>}
      </div>
      <div className="flex min-w-0 items-center gap-3.5 px-[18px] py-3.5">
        {species ? (
          <PetAvatar species={species} />
        ) : (
          <span className="grid size-11 shrink-0 place-items-center rounded-[14px] bg-line-soft text-muted">
            <Icon name="paw" className="size-6" />
          </span>
        )}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 font-semibold">
            <span>{petName}</span>
            <AppointmentTypeLabel type={appointment.type} />
          </div>
          {description && <div className="mt-0.5 text-[13px] leading-5 text-muted">{description}</div>}
          {stay && <div className="text-[13px] text-muted">Tiền lưu trú: {formatMoney(stay.amount)}</div>}
          {appointment.status !== "Cancelled" && payments.data?.some((item) => item.status === "Unpaid") && (
            <p className="mt-1 text-xs font-semibold text-apricot-700">Chưa thanh toán</p>
          )}
          {showRequest && (
            <div className="mt-2 flex flex-wrap items-center gap-2 text-sm font-semibold text-apricot-700">
              Cần bạn xác nhận chi phí mới
              <CostCountdown key={request.expiresAt} expiresAt={request.expiresAt} onExpire={() => {
                setNow(Date.now());
                void detail.refetch();
              }} />
            </div>
          )}
        </div>
      </div>
      <div className="flex flex-col items-end justify-center gap-2 px-[18px] py-3.5 max-sm:col-span-full max-sm:flex-row max-sm:items-center max-sm:justify-start max-sm:border-t max-sm:border-line-soft">
        <StatusBadge status={appointment.status} />
        <span className="text-xs text-muted">{formatAppointmentCode(appointment.appointmentId)}</span>
      </div>
    </div>
  );
}

