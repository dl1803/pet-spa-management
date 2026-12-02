import { useQueries } from "@tanstack/react-query";
import Link from "next/link";
import { PaymentBadge } from "@/components/domain/payment-badge";
import { StatusBadge } from "@/components/domain/status-badge";
import { listCages } from "@/lib/api/endpoints/cages";
import type { Appointment } from "@/lib/api/types";
import { formatAppointmentCode, formatDate, formatNameList, formatTime, formatTimeRange } from "@/lib/format";
import { APPOINTMENT_TYPE_LABELS, PAYMENT_KIND_LABELS } from "@/lib/labels";
import { useAppointment } from "@/lib/queries/appointments";
import { CAGE_PAGE_SIZE, cageKeys, useCages } from "@/lib/queries/cages";
import { useAppointmentPayments } from "@/lib/queries/payments";
import { ROUTES, withQuery } from "@/lib/routes";
import { CANCEL_REASON_LABELS, mayHaveAppointmentPayments, needsAppointmentDetail } from "../list";

const HEADERS = ["Mã lịch", "Thú cưng / Khách hàng", "Thời gian", "Nhân viên / Chuồng", "Trạng thái", "Thanh toán", "Thao tác"];
const ACTION_CELL = "px-4 py-3 text-right max-[640px]:sticky max-[640px]:right-0 max-[640px]:border-l max-[640px]:border-line-soft";

function AppointmentTime({ appointment }: { appointment: Appointment }) {
  if (appointment.type === "Spa") {
    if (!appointment.slotStart) return <span className="text-muted">–</span>;
    return (
      <>
        <div>{formatDate(appointment.slotStart)}</div>
        <div className="text-xs text-muted">
          {appointment.slotEnd ? formatTimeRange(appointment.slotStart, appointment.slotEnd) : formatTime(appointment.slotStart)}
        </div>
      </>
    );
  }

  const { plannedCheckIn, plannedCheckOut } = appointment;
  return (
    <>
      {plannedCheckIn && <div>Nhận {formatTime(plannedCheckIn)} · {formatDate(plannedCheckIn)}</div>}
      {plannedCheckOut && <div className="text-xs text-muted">Trả {formatTime(plannedCheckOut)} · {formatDate(plannedCheckOut)}</div>}
      {!plannedCheckIn && !plannedCheckOut && <span className="text-muted">–</span>}
    </>
  );
}

function AppointmentRow({ appointment, cageCode, listSearch }: { appointment: Appointment; cageCode?: string; listSearch?: string }) {
  const { appointmentId, type, status, cancelReason } = appointment;
  const pending = status === "Pending";
  const detailEnabled = needsAppointmentDetail(appointment);
  const paymentsEnabled = mayHaveAppointmentPayments(appointment);
  const detailQuery = useAppointment(appointmentId, detailEnabled);
  const payments = useAppointmentPayments(appointmentId, paymentsEnabled);
  const detail = !detailQuery.isError && detailQuery.data?.status === status ? detailQuery.data : undefined;
  const code = formatAppointmentCode(appointmentId);
  const action = pending ? "Xử lý" : "Xem";
  const href = pending
    ? withQuery(ROUTES.pending, { appointmentId, list: listSearch })
    : withQuery(ROUTES.appointmentDetail(appointmentId), { list: listSearch });

  function assignmentLabel() {
    if (type === "Hotel") return appointment.cageId ? cageCode ?? "Đã gán chuồng" : "Chưa gán";
    if (pending) return "Chưa phân công";
    if (detailEnabled && detailQuery.isError) return "Không tải được";
    if (!detail?.staff) return detailEnabled && detailQuery.isPending ? "Đang tải…" : "–";
    const assigned = detail.staff.filter((staff) => status === "Completed" || staff.isHolding);
    if (assigned.length === 0) return "Chưa phân công";
    const names = assigned.map((staff) => staff.fullName);
    return names.every((name): name is string => Boolean(name)) ? formatNameList(names) : "Đã phân công";
  }

  return (
    <tr className="border-t border-line-soft align-middle hover:bg-lagoon-25">
      <th scope="row" className="whitespace-nowrap px-4 py-3 text-left font-normal">
        <div className="font-semibold tabular-nums">{code}</div>
        <div className="text-xs text-muted">{APPOINTMENT_TYPE_LABELS[type]}</div>
      </th>
      <td className="px-4 py-3">
        <div className="font-semibold">{appointment.petName || "–"}</div>
        {appointment.customerName && <div className="text-xs text-muted">{appointment.customerName}</div>}
      </td>
      <td className="whitespace-nowrap px-4 py-3 tabular-nums"><AppointmentTime appointment={appointment} /></td>
      <td className="px-4 py-3">{assignmentLabel()}</td>
      <td className="px-4 py-3">
        <StatusBadge status={status} />
        {status === "Cancelled" && cancelReason && <div className="mt-1 text-xs text-muted">{CANCEL_REASON_LABELS[cancelReason]}</div>}
        {detailEnabled && detail?.pendingCostConfirmation && (
          <div className="mt-1 text-xs font-medium text-apricot-700">Chờ khách xác nhận chi phí</div>
        )}
      </td>
      <td className="px-4 py-3">
        {!paymentsEnabled ? <span className="text-muted">–</span> : payments.isError ? (
          <span className="text-xs text-muted">Không tải được</span>
        ) : payments.data?.length ? (
          <ul className="space-y-1.5">
            {payments.data.map((payment) => (
              <li key={payment.paymentId}>
                {type === "Hotel" && <div className="mb-1 text-xs text-muted">{PAYMENT_KIND_LABELS[payment.kind]}</div>}
                <PaymentBadge status={payment.status} />
              </li>
            ))}
          </ul>
        ) : <span className="text-xs text-muted">{payments.isPending ? "Đang tải…" : "–"}</span>}
      </td>
      <td className={`${ACTION_CELL} max-[640px]:bg-white`}>
        <Link
          href={href}
          aria-label={`${action} lịch hẹn ${code}`}
          className="inline-flex min-h-[34px] items-center whitespace-nowrap rounded-control border border-control bg-white px-3 text-[13px] font-semibold text-lagoon-700 hover:bg-lagoon-25"
        >
          {action}
        </Link>
      </td>
    </tr>
  );
}

export function AppointmentsTable({ rows, listSearch }: { rows: Appointment[]; listSearch?: string }) {
  const cages = useCages({ enabled: rows.some((row) => row.type === "Hotel" && row.cageId) });
  const cageCodes = new Map(cages.data?.items.map((cage) => [cage.cageId, cage.code]));
  const needsMoreCages = cages.data && rows.some((row) => row.cageId && !cageCodes.has(row.cageId));
  const extraPageCount = needsMoreCages ? Math.ceil(cages.data.total / cages.data.pageSize) - 1 : 0;
  const extraPages = useQueries({
    queries: Array.from({ length: extraPageCount }, (_, index) => {
      const params = { page: index + 2, pageSize: CAGE_PAGE_SIZE };
      return { queryKey: cageKeys.list(params), queryFn: () => listCages(params) };
    }),
  });
  for (const page of extraPages) {
    for (const cage of page.data?.items ?? []) cageCodes.set(cage.cageId, cage.code);
  }

  return (
    <>
      <p id="appointment-table-scroll" className="border-b border-line-soft px-4 py-2 text-xs text-muted min-[641px]:sr-only">
        Cuộn ngang để xem thời gian, phân công, trạng thái và thanh toán.
      </p>
      <div role="region" aria-label="Bảng lịch hẹn" aria-describedby="appointment-table-scroll" tabIndex={0} className="overflow-x-auto">
        <table className="w-full min-w-[880px] text-left text-sm">
          <caption className="sr-only">Danh sách lịch hẹn của cửa hàng</caption>
          <thead className="bg-mist text-xs font-semibold text-muted">
            <tr>
              {HEADERS.map((header) => (
                <th scope="col" key={header} className={header === "Thao tác" ? `${ACTION_CELL} max-[640px]:bg-mist` : "px-4 py-3"}>{header}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <AppointmentRow key={row.appointmentId} appointment={row} cageCode={row.cageId ? cageCodes.get(row.cageId) : undefined} listSearch={listSearch} />
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
