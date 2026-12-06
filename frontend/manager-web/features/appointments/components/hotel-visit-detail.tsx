import { useRef, useState } from "react";
import { useToast } from "@/components/feedback/toast";
import { CounterPaymentDialog } from "@/features/payments/components/counter-payment-dialog";
import { checkCounterPayment, collectionHold } from "@/features/payments/collection";
import { useAppointmentPhotos } from "@/lib/queries/appointments";
import { useServices } from "@/lib/queries/services";
import { usePet } from "@/lib/queries/pets";
import { APPOINTMENT_STATUS_LABELS } from "@/lib/labels";
import type { AppointmentStatus, Payment } from "@/lib/api/types";
import { Avatar } from "@/components/ui/avatar";
import { VisitActions } from "./visit-actions";
import { LiveEvidencePhotos } from "./live-evidence-photos";
import { LiveStatusUpdate } from "./live-status-update";
import { PaymentBadge } from "@/components/domain/payment-badge";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { CANCEL_REASON_LABELS } from "@/features/appointments/list";
import type { AppointmentDetail } from "@/lib/api/types";
import { formatDate, formatMoney, formatTime, formatWeight } from "@/lib/format";
import { PAYMENT_KIND_LABELS, PAYMENT_METHOD_LABELS, SIZE_GROUP_LABELS } from "@/lib/labels";
import { useAppointmentCageCodes } from "@/lib/queries/cages";
import { useAppointmentPayments, useRecordCounterPayment } from "@/lib/queries/payments";

function timestamp(iso: string) {
  return `${formatTime(iso)} · ${formatDate(iso)}`;
}

export function VisitDetail({ appointment }: { appointment: AppointmentDetail }) {
  const { appointmentId, cageCode, cageId, actualWeightKg, actualCheckOut, pendingCostConfirmation } = appointment;
  const cages = useAppointmentCageCodes(cageId && !cageCode ? [cageId] : []);
  const cage = cageCode ?? (cageId ? cages.codes.get(cageId) : null);
  const payments = useAppointmentPayments(appointmentId, true, true);
  const pet = usePet(appointment.petId);
  const hotel = appointment.type === "Hotel";
  const catalog = useServices(!hotel);
  const rates = new Map(catalog.data?.map((service) => [service.serviceId, service.pricing.find((row) => row.species === pet.data?.species && row.sizeGroup === appointment.sizeGroup)?.price]));
  const photos = useAppointmentPhotos(appointmentId, !hotel);
  const [collect, setCollect] = useState<Payment | null>(null);
  const paymentHeading = useRef<HTMLDivElement>(null);
  const record = useRecordCounterPayment();
  const { showSuccess, showError } = useToast();
  const steps: AppointmentStatus[] = hotel ? ["Pending", "Confirmed", "InStay", "Completed"] : ["Pending", "Confirmed", "Received", "InProgress", "Completed"];
  if (appointment.status === "Cancelled") steps.splice(1, steps.length - 1, "Cancelled");
  const events = [{ at: appointment.createdAt, label: "Tạo lịch" }];
  if (actualCheckOut) events.push({ at: actualCheckOut, label: "Trả thú cưng" });
  if (appointment.cancelledAt) events.push({
    at: appointment.cancelledAt,
    label: appointment.cancelReason ? CANCEL_REASON_LABELS[appointment.cancelReason] : "Hủy lịch",
  });
  for (const member of appointment.staff ?? []) if (member.assignedAt) events.push({ at: member.assignedAt, label: "Phân công " + (member.fullName ?? "nhân viên spa") });
  for (const service of appointment.services ?? []) if (service.doneAt) events.push({ at: service.doneAt, label: "Hoàn thành " + (service.name ?? "dịch vụ") });
  for (const photo of photos.data ?? []) events.push({ at: photo.uploadedAt, label: photo.kind === "Before" ? "Tải ảnh trước chăm sóc" : "Tải ảnh sau chăm sóc" });
  for (const payment of payments.data ?? []) {
    if (payment.status === "Paid" && payment.paidAt) {
      events.push({ at: payment.paidAt, label: `Đã thu ${PAYMENT_KIND_LABELS[payment.kind].toLowerCase()} · ${formatMoney(payment.amount)}` });
    }
  }
  events.sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  return (
    <>
      <Card>
        <CardHeader title="Vòng đời lịch hẹn" />
        <CardBody><ol className="grid gap-2 sm:flex sm:justify-between">{steps.map((step, index) =>
          <li key={step} aria-current={step === appointment.status ? "step" : undefined}
            className="flex flex-1 flex-col gap-1 border-l-2 border-line pl-3 text-sm text-muted sm:border-l-0 sm:border-t-2 sm:pl-0 sm:pt-2 aria-[current=step]:border-lagoon aria-[current=step]:font-semibold aria-[current=step]:text-lagoon-800">
            <span>{index < steps.indexOf(appointment.status) ? "✓ " : ""}{APPOINTMENT_STATUS_LABELS[step]}</span>
            {step === "Pending" && <time dateTime={appointment.createdAt} className="text-xs">{timestamp(appointment.createdAt)}</time>}
            {step === "Cancelled" && appointment.cancelledAt && <time dateTime={appointment.cancelledAt} className="text-xs">{timestamp(appointment.cancelledAt)}</time>}
          </li>)}</ol></CardBody>
      </Card>
      <div className="grid items-start gap-5 min-[1100px]:grid-cols-[minmax(0,1fr)_minmax(280px,340px)]">
        <div className="grid min-w-0 gap-5">
          {!hotel && <Card><CardHeader title="Dịch vụ và tiến độ" /><CardBody>
            <p>{appointment.services?.filter((s) => s.isDone).length ?? 0} / {appointment.services?.length ?? 0} xong</p>
            <ul className="divide-y divide-line-soft">{appointment.services?.map((service) => <li key={service.serviceId} className="py-2">
              <strong>{service.name ?? "Dịch vụ"}</strong> · {service.isDone ? "Đã xong" : "Chưa xong"}
              {rates.get(service.serviceId) != null && <span className="block text-sm text-muted">Giá hiện hành {formatMoney(rates.get(service.serviceId)!)}</span>}
              {service.note && <p>{service.note}</p>}
            </li>)}</ul>
          </CardBody></Card>}
          {!hotel && <LiveEvidencePhotos appointmentId={appointmentId} petName={appointment.petName ?? "thú cưng"} />}
          <Card>
            <CardHeader title={hotel ? "Chi tiết lưu trú" : "Cân nặng và chi phí"} />
            <CardBody>
              <dl className="grid grid-cols-[auto_1fr] gap-x-5 gap-y-3 text-sm">
                {hotel && <><dt>Chuồng</dt>
                <dd className="font-semibold">{cage ?? (!cageId ? "Chưa gán" : cages.isPending ? "Đang tải…" : "Chưa xác định được mã chuồng")}
                  {cageId && !cage && cages.isError && <Button variant="secondary" onClick={() => void cages.retry()}>Thử tải lại chuồng</Button>}
                </dd></>}
                {pet.data && <><dt>Cân nặng trong hồ sơ</dt><dd>{formatWeight(pet.data.weightKg)}</dd></>}
                <dt>Nhóm kích cỡ</dt><dd>{SIZE_GROUP_LABELS[appointment.sizeGroup]}</dd>
                <dt>Cân khi tiếp nhận</dt><dd>{actualWeightKg != null ? formatWeight(actualWeightKg) : "Chưa ghi nhận"}</dd>
                {hotel && <><dt>Trả thực tế</dt><dd>{actualCheckOut ? timestamp(actualCheckOut) : "Chưa ghi nhận"}</dd></>}
                {pendingCostConfirmation?.status === "Pending" && <>
                  <dt>Nhóm sau đối chiếu</dt><dd>{SIZE_GROUP_LABELS[pendingCostConfirmation.newSizeGroup]}</dd>
                  <dt>Chi phí chờ xác nhận</dt><dd>{formatMoney(pendingCostConfirmation.oldAmount)} → {formatMoney(pendingCostConfirmation.newAmount)}
                    <span className="block text-muted">Hạn phản hồi {timestamp(pendingCostConfirmation.expiresAt)}</span>
                  </dd>
                </>}
              </dl>
            </CardBody>
          </Card>
          <Card>
            <CardHeader title="Lịch sử thao tác" />
            <CardBody>
              <ol className="space-y-2">{events.map((event, index) => (
                <li key={index} className="flex flex-wrap gap-x-4 border-l-2 border-lagoon-200 py-1 pl-3 text-sm">
                  <time className="tabular-nums text-muted" dateTime={event.at}>{timestamp(event.at)}</time>{event.label}
                </li>
              ))}</ol>
            </CardBody>
          </Card>
        </div>
        <div className="grid min-w-0 gap-5">
          {appointment.status === "Confirmed" || (hotel && appointment.status === "InStay") ?
            <VisitActions key={appointmentId + appointment.status} appointment={appointment} /> :
            !hotel && <LiveStatusUpdate appointment={appointment} />}
          <Card>
            <div ref={paymentHeading} tabIndex={-1}><CardHeader title="Thanh toán" /></div>
            <CardBody>
              {payments.isError && <div role="alert" className="flex flex-wrap items-center gap-3">
                Chưa tải được thông tin thanh toán mới nhất.
                <Button variant="secondary" onClick={() => void payments.refetch()}>Thử tải lại</Button>
              </div>}
              {payments.isPending && <p role="status">Đang tải khoản thanh toán…</p>}
              {payments.data?.length === 0 && <p>Chưa có khoản thanh toán.</p>}
              <ul className="divide-y divide-line-soft">
                {payments.data?.map((payment) => (
                  <li key={payment.paymentId} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2">
                    <span>{PAYMENT_KIND_LABELS[payment.kind]}</span><strong>{formatMoney(payment.amount)}</strong>
                    <PaymentBadge status={payment.status} />
                    {payment.method && <span>{PAYMENT_METHOD_LABELS[payment.method]}</span>}
                    {payments.isSuccess && !payments.isFetching && payment.status === "Unpaid" && !collectionHold(payment, appointment) &&
                      <Button variant="secondary" onClick={() => setCollect(payment)}>Ghi nhận</Button>}
                    {payment.paidAt && <time dateTime={payment.paidAt}>{timestamp(payment.paidAt)}</time>}
                  </li>
                ))}
              </ul>
            </CardBody>
          </Card>
          {collect && <CounterPaymentDialog payment={{ ...collect, petName: appointment.petName }} fallbackFocusRef={paymentHeading}
            onClose={() => setCollect(null)} onSubmit={async (request) => {
              const hold = await checkCounterPayment(collect);
              if (hold) {
                setCollect(null);
                showError(hold);
                void payments.refetch();
                return;
              }
              await record.mutateAsync({ paymentId: collect.paymentId, request });
              showSuccess("Đã ghi nhận thanh toán " + formatMoney(collect.amount) + ".");
              setCollect(null);
            }} />}
          {appointment.customerName && <Card><CardHeader title="Khách hàng" /><CardBody>
            <div className="flex items-center gap-3"><Avatar name={appointment.customerName} tone="apricot" /><strong>{appointment.customerName}</strong></div>
          </CardBody></Card>}
        </div>
      </div>
    </>
  );
}
