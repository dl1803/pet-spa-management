import { PaymentBadge } from "@/components/domain/payment-badge";
import { Icon } from "@/components/icons";
import { Button, ButtonLink } from "@/components/ui/button";
import { describeStayFormula, describeStayPaid, type StayCharge } from "@/features/reception-check-in/check-in";
import type { AppointmentDetail } from "@/lib/api/types";
import { formatMoney } from "@/lib/format";
import { ROUTES, withQuery } from "@/lib/routes";

const STEP_BOX_CLASS = "flex items-center gap-3 rounded-xl border px-4 py-3.5 max-[640px]:flex-wrap";

function TodoMark() {
  return <span aria-hidden="true" className="size-[18px] shrink-0 rounded-full border-2 border-line" />;
}

type HotelStayPaymentStepProps = {
  stay: StayCharge;
  appointment: AppointmentDetail;
  // Đã đối chiếu cân nặng và không còn chờ khách xác nhận chi phí: được phép mở màn Thanh toán.
  canCollect: boolean;
  // Bước bị tô đậm khi tiếp nhận bị từ chối vì chưa thu tiền.
  isHighlighted: boolean;
};

export function HotelStayPaymentStep({ stay, appointment, canCollect, isHighlighted }: HotelStayPaymentStepProps) {
  const { payment } = stay;
  if (payment.status === "Paid") {
    const detail = describeStayPaid(payment);
    return (
      <div className={`${STEP_BOX_CLASS} border-[#BFE0CA] bg-success-50`}>
        <Icon name="check-circle" className="size-[18px] shrink-0 text-success" />
        <div className="min-w-0 grow">
          <div className="font-semibold">{`Đã thu tiền lưu trú: ${formatMoney(payment.amount)}`}</div>
          {detail !== null && <div className="text-xs text-muted">{detail}</div>}
        </div>
        <PaymentBadge status="Paid" />
      </div>
    );
  }

  const formula = describeStayFormula(appointment, stay);
  const note = "Thu tại quầy trước khi bé vào chuồng.";
  return (
    <div
      data-highlighted={isHighlighted ? "true" : undefined}
      className={`${STEP_BOX_CLASS} ${isHighlighted ? "border-lagoon ring-2 ring-lagoon/25" : "border-line"}`}
    >
      <TodoMark />
      <div className="min-w-0 grow">
        <div className="font-semibold">{`Thu tiền lưu trú: ${formatMoney(payment.amount)}`}</div>
        <div className="text-xs text-muted">{formula !== null ? `Theo bảng giá hiện tại: ${formula}. ${note}` : note}</div>
      </div>
      {canCollect ? (
        <ButtonLink variant="secondary" href={withQuery(ROUTES.payments, { appointmentId: appointment.appointmentId, from: "check-in" })}>
          Thu tiền
        </ButtonLink>
      ) : (
        <Button variant="secondary" disabled>
          Thu tiền
        </Button>
      )}
    </div>
  );
}

type HotelCageStepProps = {
  petName: string;
  cageCode: string | null;
  issue: string | null;
  loading: boolean;
  onRefresh: () => void;
};

export function HotelCageStep({ petName, cageCode, issue, loading, onRefresh }: HotelCageStepProps) {
  if (loading) return <p role="status" className="text-sm text-muted">Đang kiểm tra chuồng đã gán…</p>;
  if (issue || !cageCode) {
    return (
      <div className={`${STEP_BOX_CLASS} border-warning-line bg-apricot-50`}>
        <Icon name="alert" className="size-[18px] shrink-0 text-apricot-700" />
        <div className="min-w-0 grow basis-56">
          <div className="font-semibold">Chưa thể bàn giao thú cưng</div>
          <p className="mt-1 text-sm">{issue}</p>
          <p className="mt-1 text-xs text-muted">
            Báo quản lý mã lịch để kiểm tra và phân bổ lại chuồng trong mục Đổi lịch.
            {" Nếu đã qua giờ nhận dự kiến, quản lý cần thống nhất giờ nhận mới với khách khi đổi lịch."}
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={onRefresh}>Kiểm tra lại</Button>
      </div>
    );
  }
  return (
    <div className={`${STEP_BOX_CLASS} border-line`}>
      <TodoMark />
      <div className="min-w-0 grow">
        <div className="font-semibold">{`Đưa bé vào chuồng ${cageCode}`}</div>
        <div className="text-xs text-muted">{`Lịch chuyển sang Đang lưu trú, chuồng ${cageCode} hiển thị đang chứa ${petName}.`}</div>
      </div>
    </div>
  );
}
