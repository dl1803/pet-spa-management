import { Icon } from "@/components/icons";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import type { AppointmentDetail, AppointmentStatus } from "@/lib/api/types";
import { formatDate, formatTime } from "@/lib/format";
import { APPOINTMENT_STATUS_LABELS } from "@/lib/labels";

const SPA_STEPS = ["Pending", "Confirmed", "Received", "InProgress", "Completed"] as const;
const HOTEL_STEPS = ["Pending", "Confirmed", "InStay", "Completed"] as const;
const CANCELLED_STEPS = ["Pending", "Cancelled"] as const;

export function AppointmentProgressCard({ appointment }: { appointment: AppointmentDetail }) {
  const { status, type, createdAt, cancelledAt } = appointment;
  const steps: readonly AppointmentStatus[] = status === "Cancelled" ? CANCELLED_STEPS
    : type === "Hotel" ? HOTEL_STEPS : SPA_STEPS;
  const currentIndex = steps.indexOf(status);

  return (
    <Card>
      <CardHeader title="Tiến trình lịch hẹn" />
      <CardBody>
        <ol className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:gap-x-6">
          {steps.map((step, index) => {
            const isCurrent = step === status;
            const isComplete = index < currentIndex;
            const timestamp = step === "Pending" ? createdAt : step === "Cancelled" ? cancelledAt : null;
            return (
              <li key={step} aria-current={isCurrent ? "step" : undefined} className="flex items-start gap-2">
                <span className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border ${
                  isComplete ? "border-lagoon bg-lagoon text-white" : isCurrent
                    ? "border-current bg-white text-lagoon" : "border-line bg-line-soft"
                } ${step === "Cancelled" ? "text-danger" : ""}`}>
                  {isComplete && <Icon name="check" className="size-3" />}
                  {isCurrent && <span aria-hidden="true" className="size-2 rounded-full bg-current" />}
                </span>
                <div className={isCurrent ? "font-semibold" : "text-muted"}>
                  {isComplete && <span className="sr-only">Đã qua bước </span>}
                  {APPOINTMENT_STATUS_LABELS[step]}
                  {timestamp && (
                    <time dateTime={timestamp} className="block text-xs font-normal text-muted tabular-nums">
                      {formatDate(timestamp)}, {formatTime(timestamp)}
                    </time>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      </CardBody>
    </Card>
  );
}
