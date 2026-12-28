import { Icon } from "@/components/icons";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import type { AppointmentDetail, Species } from "@/lib/api/types";
import { formatDate, formatMoney, formatTime, formatWeight } from "@/lib/format";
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
  const active = appointment.status !== "Completed" && appointment.status !== "Cancelled";
  const showRate = appointment.type === "Spa" && appointment.status !== "Completed" && Boolean(species && appointment.services?.length);
  const catalog = useServices(showRate);
  const pricing = useHotelPricing(appointment.type === "Hotel");
  const group = appointment.pendingCostConfirmation?.newSizeGroup ?? appointment.sizeGroup;
  const staffNames = appointment.staff?.flatMap((member) => member.fullName ? [member.fullName] : []) ?? [];
  const sizeText = appointment.sizeGroup ? SIZE_GROUP_LABELS[appointment.sizeGroup] : null;
  const sizeInfo = sizeText && (
    <div>
      <dt className="text-muted">Nhóm áp dụng</dt>
      <dd className="font-semibold">{sizeText}{appointment.actualWeightKg != null && ` · Cân thực tế ${formatWeight(appointment.actualWeightKg)}`}</dd>
    </div>
  );
  if (appointment.type === "Hotel") {
    const { plannedCheckIn, plannedCheckOut, actualCheckOut, cageId } = appointment;
    const cageCode = appointment.cageCode?.trim();
    const rate = pricing.data?.pricing.find((row) => row.species === species && row.sizeGroup === appointment.sizeGroup);
    return (
      <Card>
        <CardHeader title="Chi tiết lưu trú" />
        <CardBody>
          <dl className="grid gap-3 sm:grid-cols-2">
            {sizeInfo}
            <div>
              <dt className="text-muted">Chuồng</dt>
              <dd className="font-semibold">
                {cageCode || (cageId ? "Đã xếp chuồng. Chưa có thông tin mã chuồng." : "Chưa có thông tin mã chuồng")}
              </dd>
            </div>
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
            </div>
            {rate && (
              <div>
                <dt className="text-muted">Đơn giá hiện hành mỗi đêm</dt>
                <dd className="tabular-nums">
                  <strong>{formatMoney(rate.pricePerNight + rate.foodPerNight)}/đêm</strong>
                  <span className="block text-sm text-muted">
                    Chỗ ở {formatMoney(rate.pricePerNight)} + thức ăn {formatMoney(rate.foodPerNight)}
                  </span>
                </dd>
              </div>
            )}
          </dl>
          <p className="mt-3 text-sm text-muted">
            Tiền lưu trú gồm chỗ ở và thức ăn. Phí đón trễ có thể phát sinh nếu trả bé sau thời gian miễn phí của cửa hàng.
            {pricing.data && pricing.data.lateFeePerBlock > 0 &&
              ` Mức hiện hành: ${formatMoney(pricing.data.lateFeePerBlock)} mỗi kỳ tính phí.`}
          </p>
        </CardBody>
      </Card>
    );
  }

  const services = appointment.services ?? [];
  const lines = services.map((line) => ({
    ...line,
    rate: showRate ? catalog.data?.find((s) => s.serviceId === line.serviceId)?.pricing.find(
      (row) => row.species === species && row.sizeGroup === group,
    ) : undefined,
  }));
  const allPriced = lines.length > 0 && lines.every((line) => line.rate !== undefined);
  return (
    <Card>
      <CardHeader title="Dịch vụ và tiến độ" />
      <CardBody>
        <dl className="mb-4 grid gap-3 sm:grid-cols-2">
          {sizeInfo}
          <div><dt className="text-muted">Nhân viên spa</dt>
            <dd className="font-semibold">{staffNames.join(", ") || (appointment.status === "Pending" ? "Cửa hàng xếp khi xác nhận" : "Chưa có thông tin phân công")}</dd>
          </div>
        </dl>
        <ul className="divide-y divide-line-soft">
          {lines.map(({ serviceId, name, isDone, doneAt, note, rate }) => (
            <li key={serviceId} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
              <Icon name={isDone ? "check-circle" : "timer"} className={`mt-0.5 size-5 ${isDone ? "text-lagoon" : "text-muted"}`} />
              <div className="min-w-0 break-words">
                <p className="font-semibold">{name || "Dịch vụ"}</p>
                <p className="text-sm text-muted">
                  {isDone ? "Đã xong" : appointment.status === "Cancelled" ? "Đã hủy" : "Chưa xong"}
                  {isDone && doneAt && <> lúc <time dateTime={doneAt}>{formatTime(doneAt)}, {formatDate(doneAt)}</time></>}
                </p>
                {rate && <p className="text-sm text-muted">Giá tham khảo hiện tại: {formatMoney(rate.price)} · {rate.durationMinutes} phút</p>}
                {note && <p className="mt-1 text-sm">{note}</p>}
              </div>
            </li>
          ))}
        </ul>
        {showRate && catalog.isError && <p className="mt-3 text-sm text-muted">Chưa tải được giá tham khảo.{" "}
          <button className="underline" onClick={() => void catalog.refetch()}>Thử lại</button></p>}
        {active && allPriced && <p className="mt-3 text-sm font-semibold">Tạm tính theo bảng giá hiện tại: {formatMoney(lines.reduce((sum, line) => sum + (line.rate?.price ?? 0), 0))}</p>}
        {appointment.status === "Completed" && services.length > 0 && <p className="mt-3 text-sm text-muted">Lịch này chưa có dữ liệu đơn giá và thời lượng từng dịch vụ tại thời điểm đặt.</p>}
        {active && <p className="mt-2 text-sm text-muted">Khoản thanh toán được ghi nhận khi lịch spa hoàn tất.</p>}
      </CardBody>
    </Card>
  );
}
