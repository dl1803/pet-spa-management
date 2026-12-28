"use client";

import { useId } from "react";
import { PetAvatar } from "@/components/domain/pet-avatar";
import { StatusBadge } from "@/components/domain/status-badge";
import { Icon } from "@/components/icons";
import { Card, CardBody } from "@/components/ui/card";
import type { Appointment } from "@/lib/api/types";
import { useAppointment } from "@/lib/queries/appointments";
import { useConfig } from "@/lib/queries/config";
import { useServices } from "@/lib/queries/services";
import { useHotelPricing } from "@/lib/queries/hotel-pricing";
import { formatAppointmentCode, formatMoney } from "@/lib/format";
import { SIZE_GROUP_LABELS } from "@/lib/labels";
import { usePet } from "@/lib/queries/pets";
import { countNights } from "@/lib/time";
import { getPetTitle } from "../pet-summary";
import { formatHoldUntil, formatSlotRange } from "../spa-summary";
import { formatStayMoment, getStaySummary } from "../stay-summary";
import { HotelAssignment } from "./hotel-assignment";
import { PetProfilePanel } from "./pet-profile-panel";
import { SpaAssignment } from "./spa-assignment";

function InfoCell({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="rounded-xl bg-mist px-4 py-3">
      <div className="text-xs text-muted">{label}</div>
      <div className="break-words font-semibold">{value}</div>
      {note && <div className="text-xs text-muted">{note}</div>}
    </div>
  );
}

// Ô thông tin chỉ dựng từ trường GET /appointments trả về; trường thiếu thì bỏ ô, không thay bằng số liệu giả.
function getInfoCells(appointment: Appointment) {
  const cells: { label: string; value: string; note?: string }[] = [];
  if (appointment.type === "Spa") {
    if (appointment.slotStart && appointment.slotEnd) {
      cells.push({ label: "Khung giờ", value: formatSlotRange(appointment.slotStart, appointment.slotEnd) });
    }
    if (appointment.staffRequired) cells.push({ label: "Số nhân viên cần", value: `${appointment.staffRequired} người` });
    return cells;
  }
  if (appointment.plannedCheckIn) cells.push({ label: "Nhận", value: formatStayMoment(appointment.plannedCheckIn) });
  if (appointment.plannedCheckOut) {
    const nights = appointment.plannedCheckIn ? countNights(appointment.plannedCheckIn, appointment.plannedCheckOut) : null;
    cells.push({
      label: "Trả",
      value: formatStayMoment(appointment.plannedCheckOut),
      note: nights !== null && nights > 0 ? `${nights} đêm` : undefined,
    });
  }
  return cells;
}

// MW-04 vùng 3, 4 và hồ sơ thú cưng của lịch đang chọn; lịch spa có thêm vùng 5, 6 (nhân viên, xác nhận, từ chối) ở SpaAssignment,
// Lịch lưu trú có thêm vùng 6, 8 (chuồng, xác nhận, từ chối) ở HotelAssignment.
type PendingDetailProps = {
  appointment: Appointment;
  // Gọi sau khi lịch được xác nhận hoặc từ chối thành công.
  onProcessed: () => void;
};

export function PendingDetail({ appointment, onProcessed }: PendingDetailProps) {
  const titleId = `${useId()}-title`;
  const { data: pet, error, isPending, refetch } = usePet(appointment.petId);
  const petName = appointment.petName ?? "Thú cưng";
  const title = pet ? getPetTitle(pet, appointment.sizeGroup) : `${petName}, nhóm ${SIZE_GROUP_LABELS[appointment.sizeGroup]}`;
  const spa = appointment.type === "Spa";
  const detail = useAppointment(appointment.appointmentId, spa, true);
  const services = useServices(spa);
  const config = useConfig(spa);
  const pricing = useHotelPricing(!spa);
  const infoCells = getInfoCells(appointment);
  if (spa) {
    const selected = detail.data?.services ?? [];
    if (selected.length) {
      infoCells.unshift({ label: "Dịch vụ", value: selected.map((item) => item.name ?? "Dịch vụ").join(", ") });
      const prices = selected.map((item) => services.data?.find((service) => service.serviceId === item.serviceId)
        ?.pricing.find((row) => row.species === pet?.species && row.sizeGroup === appointment.sizeGroup)?.price);
      if (prices.every((price): price is number => typeof price === "number")) {
        infoCells.push({ label: "Tạm tính theo bảng giá hiện hành", value: formatMoney(prices.reduce((total, price) => total + price, 0)) });
      }
    }
    const buffer = config.data?.settings["Booking.BufferMinutes"];
    const slot = infoCells.find((cell) => cell.label === "Khung giờ");
    if (slot && appointment.slotEnd && typeof buffer === "number") slot.note = formatHoldUntil(appointment.slotEnd, buffer);
  } else if (appointment.plannedCheckIn && appointment.plannedCheckOut) {
    const rate = pricing.data?.pricing.find((row) => row.species === pet?.species && row.sizeGroup === appointment.sizeGroup);
    if (rate) {
      const estimate = getStaySummary(appointment.plannedCheckIn, appointment.plannedCheckOut, rate.pricePerNight, rate.foodPerNight);
      infoCells.push({ label: "Tạm tính", value: formatMoney(estimate.total), note: estimate.formula });
    }
  }

  return (
    <section aria-labelledby={titleId}>
      <Card>
        <div className="flex items-center gap-3 border-b border-line-soft px-5 py-4 max-[640px]:flex-wrap">
          {pet ? (
            <PetAvatar species={pet.species} />
          ) : (
            <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-[14px] bg-mist text-lagoon">
              <Icon name={appointment.type === "Spa" ? "droplet" : "bed"} className="size-6" />
            </span>
          )}
          <div className="min-w-0 grow">
            <h2 id={titleId} className="break-words">{title}</h2>
            <p className="text-xs text-muted">
              {formatAppointmentCode(appointment.appointmentId)}
              {appointment.customerName ? `. ${appointment.customerName}` : ""}
            </p>
          </div>
          <StatusBadge status={appointment.status} />
        </div>
        <CardBody>
          {infoCells.length > 0 && (
            <div className="mb-5 grid grid-cols-[repeat(auto-fit,minmax(min(100%,150px),1fr))] gap-2.5">
              {infoCells.map((cell) => (
                <InfoCell key={cell.label} {...cell} />
              ))}
            </div>
          )}
          <PetProfilePanel pet={pet} isPending={isPending} error={error} onRetry={() => void refetch()} />
        </CardBody>
        {appointment.type === "Spa" ? (
          <SpaAssignment appointment={appointment} onProcessed={onProcessed} />
        ) : (
          <HotelAssignment appointment={appointment} onProcessed={onProcessed} />
        )}
      </Card>
    </section>
  );
}
