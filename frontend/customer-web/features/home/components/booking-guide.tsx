import { ErrorAlert } from "@/components/feedback/error-alert";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import type { Species } from "@/lib/api/types";
import { formatMoney } from "@/lib/format";
import { SIZE_GROUP_LABELS, SPECIES_LABELS } from "@/lib/labels";
import { useHotelPricing } from "@/lib/queries/hotel";
import { DOG_HEIGHT_THRESHOLDS, formatMeasure, WEIGHT_THRESHOLDS } from "@/lib/size-estimate";

const tableClass = "w-full text-left text-sm tabular-nums [&_td]:border-t [&_td]:border-line-soft [&_td]:p-2 [&_th]:p-2";

export function HotelRates() {
  const pricing = useHotelPricing();
  return (
    <Card>
      <CardHeader title="Giá lưu trú mỗi đêm" />
      <CardBody>
        {pricing.isPending ? <Skeleton className="h-28 w-full" /> : pricing.isError ? (
          <>
            <ErrorAlert error={pricing.error} />
            <Button variant="secondary" size="sm" onClick={() => void pricing.refetch()}>Thử lại</Button>
          </>
        ) : (
          <>
            {pricing.data.pricing.length ? (
              <div className="overflow-x-auto">
                <table className={tableClass} aria-label="Giá lưu trú mỗi đêm">
                  <thead><tr>{["Loài", "Nhóm", "Chỗ ở", "Thức ăn", "Cộng/đêm"].map((title) => <th scope="col" key={title}>{title}</th>)}</tr></thead>
                  <tbody>{pricing.data.pricing.map((row) => (
                    <tr key={`${row.species}-${row.sizeGroup}`}>
                      <td>{SPECIES_LABELS[row.species]}</td><td>{SIZE_GROUP_LABELS[row.sizeGroup]}</td>
                      <td>{formatMoney(row.pricePerNight)}</td><td>{formatMoney(row.foodPerNight)}</td>
                      <td className="font-semibold">{formatMoney(row.pricePerNight + row.foodPerNight)}</td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
            ) : <p>Chưa có giá lưu trú.</p>}
            {pricing.data.lateFeePerBlock > 0 && <p className="mt-3 text-sm text-muted">Phí đón trễ là {formatMoney(pricing.data.lateFeePerBlock)} cho mỗi khối thời gian tính phí.</p>}
          </>
        )}
      </CardBody>
    </Card>
  );
}

export function BookingGuide() {
  const sizeRows = (Object.keys(WEIGHT_THRESHOLDS) as Species[]).map((species) => ({
    label: SPECIES_LABELS[species], unit: "kg", ...WEIGHT_THRESHOLDS[species],
  }));
  sizeRows.splice(1, 0, { label: "Chó (cao vai)", unit: "cm", ...DOG_HEIGHT_THRESHOLDS });
  return (
    <div className="grid min-w-0 grid-cols-1 gap-4">
      <Card>
        <CardHeader title="Trước khi đặt lịch" />
        <CardBody>
          <ul className="list-disc space-y-2 pl-5 text-sm">
            <li>Bạn có thể tự đổi hoặc hủy trong thời hạn cho phép. Mốc mặc định là 60 phút trước giờ hẹn.</li>
            <li>Theo cấu hình mặc định, cửa hàng giữ chỗ 15 phút và tạm khóa tự đặt lịch khi khách vắng mặt quá 3 lần trong 30 ngày.</li>
            <li>Cửa hàng cân lại khi nhận bé. Nếu cần xác nhận chi phí mới, hãy phản hồi trước thời hạn ghi trên lịch hẹn.</li>
            <li>Thanh toán spa sau khi hoàn tất, tại quầy hoặc trực tuyến. Khi đã chốt chi phí lưu trú, bạn có thể chuyển khoản QR hoặc trả tại quầy trước khi gửi bé.</li>
          </ul>
        </CardBody>
      </Card>
      <Card>
        <CardHeader title="Nhóm kích cỡ dự kiến" />
        <CardBody>
          <div className="overflow-x-auto">
            <table className={tableClass} aria-label="Mốc kích cỡ mặc định">
              <thead><tr>{["Loài", "Nhỏ", "Vừa", "Lớn"].map((title) => <th scope="col" key={title}>{title}</th>)}</tr></thead>
              <tbody>{sizeRows.map(({ label, mediumFrom, largeFrom, unit }) => (
                <tr key={label}><td>{label}</td><td>Dưới {formatMeasure(mediumFrom ?? largeFrom)} {unit}</td>
                  <td>{mediumFrom === null ? "Không áp dụng" : `${formatMeasure(mediumFrom)} – dưới ${formatMeasure(largeFrom)} ${unit}`}</td>
                  <td>Từ {formatMeasure(largeFrom)} {unit}</td></tr>
              ))}</tbody>
            </table>
          </div>
          <p className="mt-3 text-sm text-muted">Các mốc là giá trị mặc định. Với chó, lấy nhóm lớn hơn giữa cân nặng và chiều cao vai. Hệ thống xác định nhóm khi lưu hồ sơ.</p>
        </CardBody>
      </Card>
    </div>
  );
}
