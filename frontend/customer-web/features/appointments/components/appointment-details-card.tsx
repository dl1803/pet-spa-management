import { Icon } from "@/components/icons";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import type { AppointmentDetail } from "@/lib/api/types";
import { formatDate, formatTime } from "@/lib/format";
import { countNights } from "@/lib/time";

function TimeRow({ label, value }: { label: string; value: string | null | undefined }) {
  if (!value) return null;
  return (
    <div>
      <dt className="text-muted">{label}</dt>
      <dd className="font-semibold tabular-nums">
        <time dateTime={value}>{formatDate(value)}, {formatTime(value)}</time>
      </dd>
    </div>
  );
}

export function AppointmentDetailsCard({ appointment }: { appointment: AppointmentDetail }) {
  if (appointment.type === "Hotel") {
    const { plannedCheckIn, plannedCheckOut, actualCheckOut } = appointment;
    return (
      <Card>
        <CardHeader title="Chi tiết lưu trú" />
        <CardBody>
          <dl className="grid gap-3 sm:grid-cols-2">
            <TimeRow label="Nhận dự kiến" value={plannedCheckIn} />
            <TimeRow label="Trả dự kiến" value={plannedCheckOut} />
            <TimeRow label="Trả thực tế" value={actualCheckOut} />
            {plannedCheckIn && plannedCheckOut && (
              <div>
                <dt className="text-muted">Số đêm tính phí theo lịch</dt>
                <dd className="font-semibold tabular-nums">{countNights(plannedCheckIn, plannedCheckOut)} đêm</dd>
              </div>
            )}
          </dl>
        </CardBody>
      </Card>
    );
  }

  if (!appointment.services?.length) return null;
  return (
    <Card>
      <CardHeader title="Dịch vụ và tiến độ" />
      <CardBody>
        <ul className="divide-y divide-line-soft">
          {appointment.services.map(({ serviceId, name, isDone, doneAt, note }) => (
            <li key={serviceId} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
              <Icon name={isDone ? "check-circle" : "timer"} className={`mt-0.5 size-5 ${isDone ? "text-lagoon" : "text-muted"}`} />
              <div className="min-w-0 break-words">
                <p className="font-semibold">{name || "Dịch vụ"}</p>
                <p className="text-sm text-muted">
                  {isDone ? "Đã xong" : "Chưa xong"}
                  {isDone && doneAt && <> lúc <time dateTime={doneAt}>{formatTime(doneAt)}, {formatDate(doneAt)}</time></>}
                </p>
                {note && <p className="mt-1 text-sm">{note}</p>}
              </div>
            </li>
          ))}
        </ul>
      </CardBody>
    </Card>
  );
}
