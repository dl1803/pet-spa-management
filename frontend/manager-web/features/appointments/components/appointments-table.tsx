import Link from "next/link";
import { PaymentBadge } from "@/components/domain/payment-badge";
import { StatusBadge } from "@/components/domain/status-badge";
import type { Appointment } from "@/lib/api/types";
import { formatAppointmentCode, formatDate, formatNameList, formatTime, formatTimeRange } from "@/lib/format";
import { APPOINTMENT_TYPE_LABELS, PAYMENT_KIND_LABELS } from "@/lib/labels";
import { useRowDetail, useRowPayments, useTablePayments } from "../table-queries";
import { useAppointmentCageCodes } from "@/lib/queries/cages";
import { ROUTES, withQuery } from "@/lib/routes";
import { CANCEL_REASON_LABELS, mayHaveAppointmentPayments, needsAppointmentDetail } from "../list";

const HEADERS = ["Mã lịch", "Thú cưng / Khách hàng", "Thời gian", "Nhân viên / Chuồng", "Trạng thái", "Thanh toán", "Thao tác"];
const ACTION_CELL = "px-4 py-3 text-center sticky right-0 z-10 max-lg:border-l max-lg:border-line-soft";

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

function AppointmentRow({ appointment, cageCode, listSearch, batch }: { appointment: Appointment; batch: ReturnType<typeof useTablePayments>; cageCode?: string; listSearch?: string }) {
  const { appointmentId, type, status, cancelReason } = appointment;
  const pending = status === "Pending";
  const detailEnabled = needsAppointmentDetail(appointment);
  const paymentsEnabled = mayHaveAppointmentPayments(appointment);
  const detailQuery = useRowDetail(appointment);
  const payments = useRowPayments(appointment, batch.isError ? undefined : batch.data, batch.isPending);
  const detail = !detailQuery.isError && detailQuery.data?.status === status ? detailQuery.data : undefined;
  const code = formatAppointmentCode(appointmentId);
  const action = pending ? "Xử lý" : "Xem";
  const href = pending
    ? withQuery(ROUTES.pending, { appointmentId, list: listSearch })
    : withQuery(ROUTES.appointmentDetail(appointmentId), { list: listSearch });

  function assignmentLabel() {
    if (type === "Hotel") return cageCode ?? (appointment.cageId ? "Đã gán chuồng" : "Chưa gán");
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
      <td className={`${ACTION_CELL} bg-white`}>
        <Link
          href={href}
          aria-label={`${action} lịch hẹn ${code}`}
          className="inline-flex min-h-[34px] min-w-14 items-center justify-center whitespace-nowrap rounded-control border border-control bg-white px-3 text-[13px] font-semibold text-lagoon-700 hover:bg-lagoon-25"
        >
          {action}
        </Link>
      </td>
    </tr>
  );
}

export function AppointmentsTable({ rows, listSearch }: { rows: Appointment[]; listSearch?: string }) {
  const batch = useTablePayments(rows);
  const missingCodes = rows.flatMap((row) => row.cageId && !row.cageCode ? [row.cageId] : []);
  const { codes } = useAppointmentCageCodes(missingCodes);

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
                <th scope="col" key={header} className={header === "Thao tác" ? `${ACTION_CELL} bg-mist` : "px-4 py-3"}>{header}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <AppointmentRow batch={batch} key={row.appointmentId} appointment={row} cageCode={row.cageCode ?? (row.cageId ? codes.get(row.cageId) : undefined)} listSearch={listSearch} />
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
