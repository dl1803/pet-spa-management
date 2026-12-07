import { Icon } from "@/components/icons";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import type { AppointmentDetail, AppointmentStatus, Notification } from "@/lib/api/types";
import { formatDate, formatTime } from "@/lib/format";
import { APPOINTMENT_STATUS_LABELS } from "@/lib/labels";
import { useCancelledAppointmentEvents } from "@/lib/queries/notifications";

const SPA_STEPS = ["Pending", "Confirmed", "Received", "InProgress", "Completed"] as const;
const HOTEL_STEPS = ["Pending", "Confirmed", "InStay", "Completed"] as const;
// Một phân công nhân viên có thể tồn tại ngay ở Pending. Chỉ thông báo xác nhận
// gửi cho khách hoặc dấu vết nghiệp vụ ở bước sau mới chứng minh lịch đã được duyệt.
function reachedBeforeCancellation(appointment: AppointmentDetail, events: Notification[]): AppointmentStatus {
  const confirmed = events.some((event) => event.type === "ConfirmedAssigned");
  const changes = events.filter((event) => event.type === "StatusChanged");
  if (appointment.type === "Hotel") {
    if (appointment.actualCheckOut || changes.some((event) => event.message.endsWith("đang lưu trú."))) return "InStay";
    if (appointment.cageId || appointment.actualWeightKg != null || appointment.cancelReason === "CostNotConfirmed") return "Confirmed";
  } else {
    if (appointment.services?.some((service) => service.isDone) ||
      changes.some((event) => event.message.endsWith("đang được thực hiện."))) return "InProgress";
    if (appointment.actualWeightKg != null || appointment.cancelReason === "CostNotConfirmed" ||
      changes.some((event) => event.message.endsWith("đã được tiếp nhận."))) return "Received";
  }
  return confirmed || appointment.cancelReason === "NoShow" ? "Confirmed" : "Pending";
}

export function AppointmentProgressCard({ appointment }: { appointment: AppointmentDetail }) {
  const { status, type, createdAt, cancelledAt } = appointment;
  const events = useCancelledAppointmentEvents(appointment);
  const lifecycle: readonly AppointmentStatus[] = type === "Hotel" ? HOTEL_STEPS : SPA_STEPS;
  const lastReached = reachedBeforeCancellation(appointment, events.data ?? []);
  const steps: readonly AppointmentStatus[] = status === "Cancelled"
    ? [...lifecycle.slice(0, lifecycle.indexOf(lastReached) + 1), "Cancelled"] : lifecycle;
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
        {status === "Cancelled" && events.isLoading && <p className="mt-3 text-sm text-muted" role="status">Đang tải các mốc trước khi hủy…</p>}
        {status === "Cancelled" && events.isSuccess && lastReached === "Pending" && (
          <p className="mt-3 text-sm text-muted">Chưa có dữ liệu xác nhận mốc nào khác giữa lúc tạo và hủy lịch.</p>
        )}
        {status === "Cancelled" && events.isError && (
          <p className="mt-3 text-sm text-muted">Chưa tải được thông báo để đối chiếu các mốc trước khi hủy.{" "}
            <button type="button" className="font-semibold underline" onClick={() => void events.refetch()}>Thử lại</button>
          </p>
        )}
      </CardBody>
    </Card>
  );
}
