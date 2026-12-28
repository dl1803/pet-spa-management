"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { PetAvatar } from "@/components/domain/pet-avatar";
import { ReceiptButton } from "@/components/domain/receipt-button";
import { PaymentBadge } from "@/components/domain/payment-badge";
import { StatusBadge } from "@/components/domain/status-badge";
import { Alert } from "@/components/feedback/alert";
import { ErrorAlert } from "@/components/feedback/error-alert";
import { ForbiddenState } from "@/components/feedback/forbidden-state";
import { Icon } from "@/components/icons";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { parseReceptionDateKey, resolveAppointmentFilter } from "@/features/reception-appointments/list";
import { canCheckOut } from "@/features/reception-check-out/check-out";
import { isCounterPaymentDue } from "@/features/reception-payments/load-payments";
import { AppointmentDetailHeader } from "@/features/spa-appointments/components/appointment-detail-header";
import { PetProfileCard } from "@/features/spa-appointments/components/pet-profile-card";
import { isForbiddenError, toApiError } from "@/lib/api/errors";
import type { AppointmentDetail, AppointmentStatus } from "@/lib/api/types";
import { formatAppointmentCode, formatDayAndTime, formatMoney, formatWeight } from "@/lib/format";
import { APPOINTMENT_STATUS_LABELS, PAYMENT_KIND_LABELS, PAYMENT_METHOD_LABELS, SIZE_GROUP_LABELS } from "@/lib/labels";
import { useAppointment } from "@/lib/queries/appointments";
import { useCageCodes } from "@/lib/queries/cages";
import { useAppointmentPayments } from "@/lib/queries/payments";
import { usePet } from "@/lib/queries/pets";
import { useServices } from "@/lib/queries/services";
import { ROUTES, withQuery } from "@/lib/routes";
import { countNights } from "@/lib/time";

const LIFECYCLE: Record<AppointmentDetail["type"], AppointmentStatus[]> = {
  Spa: ["Pending", "Confirmed", "Received", "InProgress", "Completed"],
  Hotel: ["Pending", "Confirmed", "InStay", "Completed"],
};

function Details({ rows }: { rows: { label: string; value: string }[] }) {
  return (
    <dl className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-x-4 gap-y-3">
      {rows.map(({ label, value }) => (
        <div key={label} className="contents">
          <dt className="text-muted">{label}</dt>
          <dd className="font-semibold">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function AppointmentLifecycle({ appointment }: { appointment: AppointmentDetail }) {
  const stages = appointment.status === "Cancelled" ? ["Cancelled" as const] : LIFECYCLE[appointment.type];
  return (
    <Card>
      <CardHeader title="Trạng thái lịch hẹn" />
      <CardBody>
        <ol className="flex flex-wrap items-center gap-2" aria-label="Các bước của lịch hẹn">
          {stages.map((status) => (
            <li key={status} aria-current={status === appointment.status ? "step" : undefined}>
              {status === appointment.status ? <StatusBadge status={status} /> : (
                <span className="inline-flex rounded-label bg-mist px-2.5 py-1 text-xs font-medium text-muted">
                  {APPOINTMENT_STATUS_LABELS[status]}
                </span>
              )}
            </li>
          ))}
        </ol>
        <p className="mt-2 text-sm text-muted">Tạo lịch lúc {formatDayAndTime(appointment.createdAt)}</p>
        {appointment.cancelledAt && (
          <p className="mt-2 text-sm text-muted">Hủy lúc {formatDayAndTime(appointment.cancelledAt)}</p>
        )}
      </CardBody>
    </Card>
  );
}

export function StaffAppointmentDetailScreen({ receptionist }: { receptionist: boolean }) {
  const { appointmentId } = useParams<{ appointmentId: string }>();
  const searchParams = useSearchParams();
  const date = parseReceptionDateKey(searchParams.get("date"));
  const filter = resolveAppointmentFilter(searchParams.get("filter"));
  const listHref = withQuery(ROUTES.appointments, { date, filter: filter === "all" ? null : filter });
  const detail = useAppointment(appointmentId, { refetchInterval: 30_000 });
  const appointment = detail.data;
  const pet = usePet(appointment?.petId ?? null);
  const payments = useAppointmentPayments(appointment?.appointmentId);
  const cageCodes = useCageCodes([receptionist && !appointment?.cageCode ? appointment?.cageId : null]);
  const catalog = useServices({ species: pet.data?.species, sizeGroup: appointment?.sizeGroup }, {
    enabled: appointment?.type === "Spa" && !!pet.data,
  });

  if (isForbiddenError(detail.error)) return <ForbiddenState />;
  if (detail.isPending) {
    return (
      <div role="status" aria-busy="true">
        <span className="sr-only">Đang tải lịch hẹn…</span>
        <Skeleton className="mb-4 h-24 w-full rounded-panel" />
        <Skeleton className="h-64 w-full rounded-panel" />
      </div>
    );
  }
  if (detail.error && toApiError(detail.error).status === 404) {
    return (
      <EmptyState
        icon="calendar"
        title="Không tìm thấy lịch hẹn"
        description="Lịch hẹn này không còn tồn tại."
        action={<ButtonLink href={listHref} variant="secondary">Về danh sách lịch hẹn</ButtonLink>}
      />
    );
  }
  if (!appointment) {
    return (
      <div className="space-y-3">
        <ErrorAlert error={detail.error} />
        <Button variant="secondary" onClick={() => void detail.refetch()}>Thử lại</Button>
      </div>
    );
  }

  const { status, type, slotStart, slotEnd, plannedCheckIn, plannedCheckOut, actualCheckOut, cageId, sizeGroup } = appointment;
  const startTime = type === "Spa" ? slotStart : plannedCheckIn;
  const code = formatAppointmentCode(appointmentId);
  const petName = appointment.petName || pet.data?.name || "thú cưng";
  const staff = appointment.staff?.flatMap(({ fullName }) => fullName ? [fullName] : []) ?? [];
  const cageCode = appointment.cageCode ?? (cageId ? cageCodes.get(cageId) : undefined);
  const services = (appointment.services ?? []).map((service) => ({
    ...service,
    rate: catalog.data?.find((entry) => entry.serviceId === service.serviceId)?.pricing.find(
      (row) => row.species === pet.data?.species && row.sizeGroup === sizeGroup,
    ),
  }));
  const estimate = services.length && services.every((service) => service.rate)
    ? services.reduce((sum, service) => sum + (service.rate?.price ?? 0), 0) : null;
  const counterHref = withQuery(ROUTES.payments, { appointmentId });
  const hasDuePayment = receptionist && !appointment.pendingCostConfirmation &&
    payments.data?.some((payment) => isCounterPaymentDue(payment, appointment));

  return (
    <>
      {receptionist ? <header className="mb-5">
        <nav aria-label="Đường dẫn" className="mb-3 flex items-center gap-1.5 text-sm text-muted">
          <Link href={listHref} className="hover:text-lagoon">Lịch hẹn</Link>
          <Icon name="chev-r" className="size-3.5" />
          <span aria-current="page">{code}</span>
        </nav>
        <div className="flex flex-wrap items-center gap-4">
          {pet.data && <PetAvatar species={pet.data.species} size="xl" />}
          <div className="min-w-0 grow">
            <div className="flex flex-wrap items-center gap-2">
              <h1>Lịch {type === "Spa" ? "spa" : "lưu trú"} của {petName}</h1>
              <StatusBadge status={status} />
            </div>
            <p className="mt-1 text-muted">
              {code}{startTime && ` · ${formatDayAndTime(startTime)}`}
            </p>
          </div>
          {status === "Confirmed" && (
            <ButtonLink href={withQuery(ROUTES.checkIn, { appointmentId })}>Tiếp nhận thú cưng</ButtonLink>
          )}
          {canCheckOut(appointment) && (
            <ButtonLink href={withQuery(ROUTES.checkOut, { appointmentId })}>Trả thú cưng</ButtonLink>
          )}
        </div>
      </header> : <AppointmentDetailHeader appointment={appointment} pet={pet.data} petFailed={pet.isError} />}

      {detail.error && <ErrorAlert error={detail.error} className="mb-4" />}
      {appointment.pendingCostConfirmation && (
        <Alert tone="warn" className="mb-4">Đang chờ khách xác nhận chi phí mới.</Alert>
      )}
      <div className="grid gap-4">
        <AppointmentLifecycle appointment={appointment} />
        <div className="grid items-start gap-4 md:grid-cols-2">
          <div className="grid gap-4">
            <PetProfileCard
              pet={pet.data}
              isPending={pet.isPending}
              error={pet.error}
              action={receptionist && pet.data ? (
                <ButtonLink
                  href={withQuery(ROUTES.customerPetEdit(appointment.customerId, appointment.petId), { fromAppointment: appointmentId })}
                  variant="secondary"
                  size="sm"
                >
                  Sửa hồ sơ
                </ButtonLink>
              ) : null}
            />
            <Card>
              <CardHeader title="Khách hàng" />
              <CardBody><p className="font-semibold">{appointment.customerName || "—"}</p></CardBody>
            </Card>
          </div>
          <div className="grid gap-4">
            <Card>
              <CardHeader title={type === "Hotel" ? "Thông tin lưu trú" : "Dịch vụ và phân công"} />
              <CardBody>
                <Details rows={[
                  ...(type === "Hotel" ? [
                    { label: "Nhận dự kiến", value: plannedCheckIn ? formatDayAndTime(plannedCheckIn) : "—" },
                    { label: "Trả dự kiến", value: plannedCheckOut ? formatDayAndTime(plannedCheckOut) : "—" },
                    ...(actualCheckOut ? [{ label: "Trả thực tế", value: formatDayAndTime(actualCheckOut) }] : []),
                    { label: "Số đêm", value: plannedCheckIn && plannedCheckOut ? String(countNights(plannedCheckIn, plannedCheckOut)) : "—" },
                    { label: "Chuồng", value: cageCode ?? (cageId ? "Đã xếp chuồng" : "Chưa có chuồng") },
                  ] : [
                    { label: "Bắt đầu", value: slotStart ? formatDayAndTime(slotStart) : "—" },
                    { label: "Kết thúc dự kiến", value: slotEnd ? formatDayAndTime(slotEnd) : "—" },
                    { label: "Nhân viên spa", value: staff.join(", ") || (status === "Pending" ? "Chờ quản lý xếp" : "—") },
                    { label: "Số nhân viên cần", value: appointment.staffRequired?.toString() ?? "—" },
                  ]),
                  { label: "Nhóm kích cỡ áp dụng", value: SIZE_GROUP_LABELS[sizeGroup] },
                  ...(appointment.actualWeightKg != null ? [
                    { label: "Cân nặng thực tế", value: formatWeight(appointment.actualWeightKg) },
                  ] : []),
                ]} />
                {services.length > 0 && (
                  <ul className="mt-4 divide-y divide-line-soft border-t border-line-soft">
                    {services.map((service) => (
                      <li key={service.serviceId} className="flex flex-wrap justify-between gap-x-4 gap-y-1 py-2.5">
                        <div>
                          <p className="font-semibold">{service.name || "Dịch vụ spa"}</p>
                          <p className="text-xs text-muted">
                            {service.isDone ? "Đã hoàn tất" : "Chưa hoàn tất"}
                            {service.rate && ` · ${service.rate.durationMinutes} phút`}
                          </p>
                        </div>
                        {service.rate && <span className="text-sm tabular-nums">{formatMoney(service.rate.price)}</span>}
                      </li>
                    ))}
                  </ul>
                )}
              </CardBody>
            </Card>
            <Card>
              <CardHeader title="Thanh toán">
                {hasDuePayment && <ButtonLink href={counterHref} variant="secondary" size="sm">Thu tiền tại quầy</ButtonLink>}
              </CardHeader>
              <CardBody>
                {payments.isPending ? (
                  <p role="status" className="text-muted">Đang tải khoản thanh toán…</p>
                ) : payments.isError ? (
                  <div className="space-y-3">
                    <ErrorAlert error={payments.error} />
                    <Button variant="secondary" size="sm" onClick={() => void payments.refetch()}>Thử lại</Button>
                  </div>
                ) : payments.data.length === 0 ? (
                  <div className="space-y-1 text-muted">
                    {estimate !== null && status !== "Cancelled" && status !== "Completed" && (
                      <p>Tạm tính theo bảng giá hiện tại <strong className="text-ink">{formatMoney(estimate)}</strong></p>
                    )}
                    <p>{type === "Spa" && status !== "Cancelled" && status !== "Completed"
                      ? "Khoản thanh toán phát sinh khi lịch hẹn hoàn tất."
                      : "Chưa có khoản thanh toán."}</p>
                  </div>
                ) : (
                  <ul className="divide-y divide-line-soft">
                    {payments.data.map((payment) => (
                      <li key={payment.paymentId} className="flex flex-wrap items-start justify-between gap-2 py-3 first:pt-0 last:pb-0">
                        <div>
                          <p className="font-semibold">{PAYMENT_KIND_LABELS[payment.kind]}</p>
                          <span className="text-sm text-muted">
                            {[payment.method ? PAYMENT_METHOD_LABELS[payment.method] : null,
                              payment.paidAt ? formatDayAndTime(payment.paidAt) : null].filter(Boolean).join(" · ")}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold tabular-nums">{formatMoney(payment.amount)}</span>
                          <PaymentBadge status={payment.status} />
                          {receptionist && <ReceiptButton payment={payment} petName={petName} />}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </CardBody>
            </Card>
          </div>
        </div>
      </div>
    </>
  );
}
