import { Icon } from "@/components/icons";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import type { AppointmentDetail, Species } from "@/lib/api/types";
import { formatDate, formatMoney, formatTime } from "@/lib/format";
import { SIZE_GROUP_LABELS } from "@/lib/labels";
import { useHotelPricing } from "@/lib/queries/hotel";
import { useServices } from "@/lib/queries/services";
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

export function AppointmentDetailsCard({ appointment, species }: { appointment: AppointmentDetail; species?: Species }) {
  const { sizeGroup } = appointment;
  const catalog = useServices(appointment.type === "Spa" && !!appointment.services?.length && !!species);
  const pricing = useHotelPricing(appointment.type === "Hotel");
  if (appointment.type === "Hotel") {
    const { plannedCheckIn, plannedCheckOut, actualCheckOut, cageId } = appointment;
    const cageCode = appointment.cageCode?.trim();
    const rate = pricing.data?.pricing.find((row) => row.species === species && row.sizeGroup === sizeGroup);
    return (
      <Card>
        <CardHeader title="Chi tiết lưu trú" />
        <CardBody>
          <dl className="grid gap-3 sm:grid-cols-2">
            {(cageCode || cageId) && (
              <div>
                <dt className="text-muted">Chuồng</dt>
                <dd className="font-semibold">{cageCode || "Đã xếp chuồng"}</dd>
              </div>
            )}
            <TimeRow label="Nhận dự kiến" value={plannedCheckIn} />
            <TimeRow label="Trả dự kiến" value={plannedCheckOut} />
            <TimeRow label="Trả thực tế" value={actualCheckOut} />
            {plannedCheckIn && plannedCheckOut && (
              <div>
                <dt className="text-muted">Số đêm tính phí theo lịch</dt>
                <dd className="font-semibold tabular-nums">{countNights(plannedCheckIn, plannedCheckOut)} đêm</dd>
              </div>
            )}
            <div>
              <dt className="text-muted">Thức ăn</dt>
              <dd className="font-semibold">Cửa hàng chuẩn bị trong thời gian lưu trú</dd>
              {rate && <p className="text-sm text-muted">Giá hiện hành {formatMoney(rate.foodPerNight)}/đêm</p>}
            </div>
          </dl>
          <p className="mt-3 text-sm text-muted">
            Đón sau thời gian miễn phí có thể phát sinh phí trả muộn.
            {pricing.data && pricing.data.lateFeePerBlock > 0
              ? ` Mức hiện hành: ${formatMoney(pricing.data.lateFeePerBlock)} mỗi kỳ tính phí.`
              : " Hỏi lễ tân để biết mức áp dụng cho lịch này."}
          </p>
        </CardBody>
      </Card>
    );
  }

  if (!appointment.services?.length) return null;
  return (
    <Card>
      <CardHeader title="Dịch vụ và tiến độ" />
      <CardBody>
        <p className="text-sm text-muted">Nhóm {SIZE_GROUP_LABELS[sizeGroup]}. Giá và thời lượng tham khảo theo danh mục hiện hành.</p>
        <ul className="divide-y divide-line-soft">
          {appointment.services.map(({ serviceId, name, isDone, doneAt, note }) => {
            const rate = catalog.data?.find((service) => service.serviceId === serviceId)?.pricing
              .find((row) => row.species === species && row.sizeGroup === sizeGroup);
            return (
              <li key={serviceId} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                <Icon name={isDone ? "check-circle" : "timer"} className={`mt-0.5 size-5 ${isDone ? "text-lagoon" : "text-muted"}`} />
                <div className="min-w-0 break-words">
                  <p className="font-semibold">{name || "Dịch vụ"}</p>
                  <p className="text-sm text-muted">
                    {isDone ? "Đã xong" : "Chưa xong"}
                    {isDone && doneAt && <> lúc <time dateTime={doneAt}>{formatTime(doneAt)}, {formatDate(doneAt)}</time></>}
                  </p>
                  {rate && <p className="text-sm text-muted">{formatMoney(rate.price)} · {rate.durationMinutes} phút</p>}
                  {note && <p className="mt-1 text-sm">{note}</p>}
                </div>
              </li>
            );
          })}
        </ul>
      </CardBody>
    </Card>
  );
}
