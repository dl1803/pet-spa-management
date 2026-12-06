import { useEffect, useId, useRef, useState } from "react";
import { ErrorAlert } from "@/components/feedback/error-alert";
import { useToast } from "@/components/feedback/toast";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { VisitAction } from "@/lib/api/endpoints/appointments";
import { toApiError } from "@/lib/api/errors";
import type { AppointmentDetail } from "@/lib/api/types";
import { formatMoney } from "@/lib/format";
import { useUpdateVisit } from "@/lib/queries/appointments";
import { useConfig } from "@/lib/queries/config";
import { checkInHold } from "../check-in-window";
import { useAppointmentPayments } from "@/lib/queries/payments";

export function VisitActions({ appointment }: { appointment: AppointmentDetail }) {
  const { appointmentId, status, type, pendingCostConfirmation, actualWeightKg } = appointment;
  const mutation = useUpdateVisit(appointmentId);
  const payments = useAppointmentPayments(appointmentId, type === "Hotel", true);
  const config = useConfig(status === "Confirmed", 60_000);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const refresh = () => setNow(Date.now());
    const timer = window.setInterval(refresh, 1000);
    window.addEventListener("focus", refresh);
    return () => { window.clearInterval(timer); window.removeEventListener("focus", refresh); };
  }, []);
  const { showSuccess } = useToast();
  const weightId = useId();
  const [weight, setWeight] = useState("");
  const sending = useRef(false);
  const confirmed = status === "Confirmed";
  const hotel = type === "Hotel";
  if (!confirmed && !(hotel && status === "InStay")) return null;

  const needsWeight = confirmed && (!hotel || actualWeightKg == null);
  const normalized = weight.trim().replace(",", ".");
  const kg = Number(normalized);
  const validWeight = /^\d{1,3}(\.\d{1,2})?$/.test(normalized) && kg > 0;
  const waitingCost = pendingCostConfirmation?.status === "Pending";
  const stayPaid = payments.data?.some((p) => p.kind === "Stay" && p.status === "Paid");
  const lateFeeDue = payments.data?.some((p) => p.kind === "LateFee" && p.status === "Unpaid");
  const action = !confirmed ? "check-out" : needsWeight && hotel ? "weight-check" : "check-in";
  const label = action === "check-out" ? "Ghi nhận trả thú cưng" : action === "weight-check" ? "Đối chiếu cân nặng" : "Tiếp nhận";
  const minutes = config.isSuccess ? config.data.settings["Booking.HoldMinutes"] : undefined;
  const windowHold = action === "check-in" ? checkInHold(appointment, now, typeof minutes === "number" ? minutes : undefined) : null;
  let hold = "";
  if (waitingCost) hold = "Đang chờ khách xác nhận chi phí mới.";
  else if (hotel && !needsWeight && (!payments.isSuccess || payments.isFetching)) hold = "Cần tải các khoản thanh toán.";
  else if (hotel && confirmed && !needsWeight && !stayPaid) hold = "Cần thu tiền lưu trú trước khi tiếp nhận.";
  else if (action === "check-out" && lateFeeDue) hold = "Ghi nhận khoản phí trả muộn, sau đó xác nhận trả thú cưng.";

  if (!hold && windowHold) hold = windowHold;

  async function submit() {
    if (sending.current || hold || (needsWeight && !validWeight)) return;
    if (action === "check-in" && checkInHold(appointment, Date.now(), typeof minutes === "number" ? minutes : undefined)) return;
    sending.current = true;
    const request: VisitAction = needsWeight
      ? { step: hotel ? "weight-check" : "check-in", actualWeightKg: kg }
      : { step: confirmed ? "check-in" : "check-out" };
    try {
      const result = await mutation.mutateAsync(request);
      const change = result.weightCheck;
      let message = action === "check-out" ? "Đã trả thú cưng." : action === "weight-check" ? "Đã đối chiếu cân nặng." : "Đã tiếp nhận thú cưng.";
      if (change?.result === "NEEDS_CONFIRMATION") message += " Đang chờ khách xác nhận chi phí mới.";
      if (change?.result === "PRICE_DECREASED" && change.newAmount != null) message += " Chi phí mới " + formatMoney(change.newAmount) + ".";
      showSuccess(message);
    } catch {
      // Mutation retains the server error while refreshing the appointment and its payments.
    } finally {
      sending.current = false;
    }
  }
  return <Card>
    <CardHeader title="Cập nhật trạng thái" />
    <CardBody><form className="grid gap-3" onSubmit={(event) => { event.preventDefault(); void submit(); }}>
      {needsWeight && <Field id={weightId} label="Cân nặng thực tế (kg)" required
        error={weight && !validWeight ? "Nhập cân nặng lớn hơn 0, nhỏ hơn 1000 kg, tối đa hai chữ số thập phân." : undefined}>
        <Input id={weightId} inputMode="decimal" value={weight} required onChange={(event) => setWeight(event.target.value)} />
      </Field>}
      {action === "check-out" && <p>Máy chủ ghi nhận giờ trả khi bạn xác nhận.</p>}
      {hold && <p className="text-sm text-muted">{hold}</p>}
      {action === "check-in" && config.isError && <Button variant="secondary" onClick={() => void config.refetch()}>Thử tải lại thời gian giữ chỗ</Button>}
      {mutation.error && <ErrorAlert error={mutation.error} />}
      {mutation.error && action === "check-out" && toApiError(mutation.error).code === "PAYMENT_NOT_DUE" &&
        <p className="text-sm">Kiểm tra khoản phí trả muộn trong mục Thanh toán bên dưới.</p>}
      <Button type="submit" disabled={mutation.isPending || Boolean(hold) || (needsWeight && !validWeight)}>
        {mutation.isPending ? "Đang cập nhật…" : label}
      </Button>
    </form></CardBody>
  </Card>;
}
