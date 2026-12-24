"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { StatusBadge } from "@/components/domain/status-badge";
import { PetAvatar } from "@/components/domain/pet-avatar";
import { Button } from "@/components/ui/button";
import { ErrorAlert } from "@/components/feedback/error-alert";
import { CostCountdown } from "@/features/appointments/components/cost-confirmation-banner";
import type { Appointment } from "@/lib/api/types";
import { describeSchedule, getAppointmentStart, sortByStart } from "@/lib/appointments";
import { useAppointment, useAppointments } from "@/lib/queries/appointments";
import { usePets } from "@/lib/queries/pets";
import { ROUTES } from "@/lib/routes";

function inStore({ status }: Appointment) {
  return status === "InStay" || status === "Received" || status === "InProgress";
}

export function CurrentAppointment() {
  const list = useAppointments();
  const pets = usePets();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  const sorted = sortByStart(list.data ?? [], "asc");
  const chosen = sorted.findLast(inStore) ?? sorted.find((item) => {
    const start = getAppointmentStart(item);
    return (item.status === "Pending" || item.status === "Confirmed") && start && Date.parse(start) >= now;
  });
  const detail = useAppointment(chosen?.appointmentId, true);
  const listStatus = chosen?.status;
  const detailStatus = detail.data?.status;
  const refreshList = list.refetch;
  useEffect(() => {
    if (detailStatus && detailStatus !== listStatus) void refreshList();
  }, [detailStatus, listStatus, refreshList]);
  if (list.isError && !list.data) return (
    <section aria-label="Lịch hẹn gần nhất" className="mb-6">
      <ErrorAlert error={list.error} /><Button size="sm" variant="secondary" onClick={() => void list.refetch()}>Thử lại</Button>
    </section>
  );
  if (!chosen) return null;
  const appointment = detail.data ?? chosen;
  if (appointment.status === "Cancelled" || appointment.status === "Completed") return null;
  const name = appointment.petName || "Thú cưng";
  const pet = pets.data?.items.find((item) => item.petId === appointment.petId);
  const confirmation = detail.isError ? null : detail.data?.pendingCostConfirmation;
  const expires = confirmation && (confirmation.status ?? "Pending") === "Pending" ? confirmation.expiresAt : undefined;
  const pending = expires && Date.parse(expires) > now;
  return (
    <section className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-panel bg-white p-5 sm:px-7 sm:py-6">
      <div className="flex items-center gap-3">
        {pet && <PetAvatar species={pet.species} />}
        <div>
        <h2>{inStore(appointment) ? `${name} đang ở cửa hàng` : `Lịch sắp tới của ${name}`}</h2>
        <p className="my-1.5 text-sm text-muted">{appointment.type === "Hotel" ? "Lưu trú" : "Spa"} · {describeSchedule(appointment)}</p>
        <StatusBadge status={appointment.status} />
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        {pending && (
          <>
            <strong>Cần bạn xác nhận chi phí mới</strong>
            <CostCountdown key={expires} expiresAt={expires} onExpire={() => {
              setNow(Date.now());
              void detail.refetch();
              void list.refetch();
            }} />
          </>
        )}
        <Link href={ROUTES.appointmentDetail(appointment.appointmentId)} className="inline-flex min-h-11 items-center font-medium text-lagoon hover:underline">
          {pending ? "Xem và xác nhận" : "Xem lịch hẹn"}
        </Link>
      </div>
    </section>
  );
}
