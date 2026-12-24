import { Icon, type IconName } from "@/components/icons";
import { Card } from "@/components/ui/card";
import type { AppointmentDetail, AppointmentStatus } from "@/lib/api/types";
import { formatDate, formatTime } from "@/lib/format";
import { APPOINTMENT_STATUS_LABELS } from "@/lib/labels";

const icons: Record<AppointmentStatus, IconName> = {
  Pending: "hourglass",
  Confirmed: "calendar",
  Received: "handover",
  InProgress: "scissors",
  InStay: "kennel",
  Completed: "check",
  Cancelled: "x",
};

export function AppointmentProgress({ appointment }: { appointment: AppointmentDetail }) {
  const { status, type, createdAt, cancelledAt, actualCheckOut } = appointment;
  const steps: AppointmentStatus[] = status === "Cancelled"
    ? ["Pending", "Cancelled"]
    : type === "Hotel"
      ? ["Pending", "Confirmed", "InStay", "Completed"]
      : ["Pending", "Confirmed", "Received", "InProgress", "Completed"];
  const current = steps.indexOf(status);

  return (
    <Card>
      <section aria-label="Vòng đời lịch hẹn" className="p-5 sm:px-7 sm:py-6">
        <div className="mb-5 flex items-baseline justify-between gap-3">
          <h2>Vòng đời lịch hẹn</h2>
          {status !== "Cancelled" && current >= 0 && (
            <span className="shrink-0 text-xs font-medium tabular-nums text-muted">Bước {current + 1} / {steps.length}</span>
          )}
        </div>
        <ol className="sm:flex">
          {steps.map((step, index) => {
            const done = index < current;
            const active = index === current;
            const time = step === "Pending" ? createdAt : step === "Cancelled" ? cancelledAt : step === "Completed" ? actualCheckOut : null;
            const tone = step === "Cancelled" ? "bg-danger text-white ring-4 ring-danger-50"
              : active ? "bg-lagoon text-white ring-4 ring-lagoon-50"
              : done ? "bg-lagoon-50 text-lagoon"
              : "bg-mist text-muted";

            return (
              <li key={step} aria-current={active ? "step" : undefined}
                className="relative flex flex-1 items-start gap-3 max-sm:pb-5 max-sm:last:pb-0 sm:flex-col sm:items-center sm:text-center">
                {index < steps.length - 1 && (
                  <span aria-hidden="true" className={`absolute left-[17px] top-[42px] h-[calc(100%-48px)] w-0.5 rounded-full sm:left-[calc(50%+26px)] sm:top-[17px] sm:h-0.5 sm:w-[calc(100%-52px)] ${done && status !== "Cancelled" ? "bg-lagoon" : "bg-line-soft"}`} />
                )}
                <span className={`grid size-9 shrink-0 place-items-center rounded-full ${tone}`}>
                  <Icon name={done ? "check" : icons[step]} />
                </span>
                <div className="max-sm:my-auto">
                  <span className={active ? "font-semibold" : done ? "font-medium" : "text-muted"}>
                    {done && <span className="sr-only">Đã qua bước </span>}
                    {APPOINTMENT_STATUS_LABELS[step]}
                  </span>
                  {time && <time dateTime={time} className="mt-1 block text-xs tabular-nums text-muted">{formatTime(time)} · {formatDate(time)}</time>}
                </div>
              </li>
            );
          })}
        </ol>
      </section>
    </Card>
  );
}
