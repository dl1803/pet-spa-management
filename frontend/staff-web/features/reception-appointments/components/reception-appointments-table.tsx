import { AppointmentTypeLabel } from "@/components/domain/appointment-type-label";
import { PetAvatar } from "@/components/domain/pet-avatar";
import { StatusBadge } from "@/components/domain/status-badge";
import { ButtonLink } from "@/components/ui/button";
import { getHotelEvent, getRowTime, type AppointmentFilter, type ReceptionAppointmentRow } from "@/features/reception-appointments/list";
import { formatTime } from "@/lib/format";
import { SPECIES_LABELS } from "@/lib/labels";
import { ROUTES, withQuery } from "@/lib/routes";
import { countNights } from "@/lib/time";

const headerClass = "px-4 py-3 text-xs font-semibold text-muted";
const HOTEL_EVENT_LABELS = { checkIn: "nhận", checkOut: "trả" } as const;

// Nhân viên (spa) hoặc chuồng (lưu trú). Chưa có thì: lịch Chờ xác nhận hiện "Chờ quản lý xếp", còn lại "—".
function Assignee({ row }: { row: ReceptionAppointmentRow }) {
  const { appointment, cageCode } = row;
  const names =
    appointment.type === "Hotel"
      ? cageCode
        ? [`Chuồng ${cageCode}`]
        : []
      : (appointment.staff ?? []).flatMap((member) => (member.fullName ? [member.fullName] : []));
  if (names.length > 0) return <>{names.join(", ")}</>;
  if (appointment.type === "Hotel" && appointment.cageId) return <>Đã xếp chuồng</>;
  if (appointment.status === "Pending") return <span className="text-muted">Chờ quản lý xếp</span>;
  return <>—</>;
}

// Bảng lịch hẹn toàn cửa hàng của lễ tân.
export function ReceptionAppointmentsTable({ rows, dateKey, filter = "all" }: {
  rows: ReceptionAppointmentRow[];
  dateKey: string;
  filter?: AppointmentFilter;
}) {
  return (
    <div className="overflow-x-auto rounded-panel">
      <table className="w-full border-collapse max-[980px]:block" aria-label="Bảng lịch hẹn">
        <thead className="text-left bg-oat max-[980px]:sr-only">
          <tr>
            <th scope="col" className={headerClass}>Giờ</th>
            <th scope="col" className={headerClass}>Thú cưng</th>
            <th scope="col" className={headerClass}>Khách hàng</th>
            <th scope="col" className={headerClass}>Loại</th>
            <th scope="col" className={headerClass}>Nhân viên / chuồng</th>
            <th scope="col" className={headerClass}>Trạng thái</th>
            <th scope="col" className={`${headerClass} text-center`}>
              <span className="sr-only">Thao tác</span>
            </th>
          </tr>
        </thead>
        <tbody className="max-[980px]:block">
          {rows.map((row) => {
            const { appointment, species, breed } = row;
            const { appointmentId, type, status, petName, customerName, plannedCheckIn, plannedCheckOut } = appointment;
            const name = petName ?? "—";
            const time = getRowTime(appointment, dateKey);
            const event = getHotelEvent(appointment, dateKey);
            const nights = type === "Hotel" && plannedCheckIn && plannedCheckOut ? countNights(plannedCheckIn, plannedCheckOut) : undefined;
            const canCheckIn = (type === "Spa" && status === "Confirmed") || (type === "Hotel" && status === "Confirmed" && event === "checkIn");
            const canCheckOut = type === "Hotel" && status === "InStay" && event === "checkOut";
            return (
              <tr key={appointmentId} className="border-t border-line-soft align-middle hover:bg-oat max-[980px]:grid max-[980px]:grid-cols-[auto_minmax(0,1fr)] max-[980px]:items-center max-[980px]:gap-3 max-[980px]:p-4 max-[980px]:first:border-t-0 max-[980px]:[&>td]:p-0">
                <td className="whitespace-nowrap px-4 py-3 tabular-nums max-[980px]:text-[17px]">
                  <span className="font-semibold">{time ? formatTime(time) : "—"}</span>
                  {event && <span className="block text-xs text-muted">{HOTEL_EVENT_LABELS[event]}</span>}
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2.5">
                    {species ? (
                      <PetAvatar species={species} size="sm" />
                    ) : (
                      <span aria-hidden="true" className="size-[34px] shrink-0 rounded-[11px] bg-mist" />
                    )}
                    <div className="min-w-0 wrap-anywhere">
                      <span className="block font-semibold">{name}</span>
                      <span className="block text-xs text-muted">
                        {species ? `${SPECIES_LABELS[species]} ${breed ?? ""}`.trim() : "—"}
                      </span>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3 max-[980px]:col-span-2 max-[980px]:wrap-anywhere"><span className="text-muted min-[980px]:hidden">Khách hàng · </span>{customerName ?? "—"}</td>
                <td className="px-4 py-3">
                  <AppointmentTypeLabel type={type} nights={nights} />
                </td>
                <td className="px-4 py-3 max-[980px]:wrap-anywhere">
                  <Assignee row={row} />
                </td>
                <td className="px-4 py-3 max-[980px]:col-span-2">
                  <StatusBadge status={status} />
                </td>
                <td className="px-4 py-3 text-center max-[980px]:col-span-2 max-[980px]:flex max-[980px]:flex-wrap max-[980px]:justify-center max-[980px]:gap-2">
                  {canCheckIn && (
                    <ButtonLink
                      href={withQuery(ROUTES.checkIn, { appointmentId })}
                      variant="secondary"
                      size="sm"
                      aria-label={`Tiếp nhận ${name}`}
                    >
                      Tiếp nhận
                    </ButtonLink>
                  )}
                  {row.unpaidSpa && (
                    <ButtonLink href={withQuery(ROUTES.payments, { appointmentId })} variant="secondary" size="sm">
                      Thu tiền
                    </ButtonLink>
                  )}
                  {canCheckOut && (
                    <ButtonLink
                      href={withQuery(ROUTES.checkOut, { appointmentId })}
                      variant="secondary"
                      size="sm"
                      aria-label={`Trả thú cưng ${name}`}
                    >
                      Trả thú cưng
                    </ButtonLink>
                  )}
                  <ButtonLink
                    href={withQuery(ROUTES.appointmentDetail(appointmentId), { date: dateKey, filter: filter === "all" ? null : filter })}
                    variant="ghost"
                    size="sm"
                    aria-label={`Xem lịch hẹn của ${name}`}
                  >
                    Xem
                  </ButtonLink>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
