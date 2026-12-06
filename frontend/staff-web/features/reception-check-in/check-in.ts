import type { IconName } from "@/components/icons";
import { toApiError } from "@/lib/api/errors";
import type {
  AppointmentDetail,
  Cage,
  CostConfirmation,
  HotelPricing,
  Payment,
  Pet,
  SizeGroup,
  Species,
  WeightCheck,
} from "@/lib/api/types";
import { formatCurrentStayRate, formatDate, formatMoney, formatShortDate, formatTime } from "@/lib/format";
import { PAYMENT_METHOD_LABELS, SIZE_GROUP_LABELS, SPECIES_LABELS } from "@/lib/labels";
import { countNights } from "@/lib/time";
import { formatKg, formatWeightDifference } from "@/features/reception-check-in/weight";

// Đơn giá lưu trú mỗi đêm của nhóm kích cỡ đang áp dụng, chỉ để giải thích công thức (số tiền thu là payment.amount).
export type StayRate = { pricePerNight: number; foodPerNight: number };

// Khoản tiền lưu trú (kind = Stay) của lịch lưu trú; null với lịch spa.
export type StayCharge = { payment: Payment; rate: StayRate | null };

export type CheckInData = {
  appointment: AppointmentDetail;
  pet: Pet;
  cage: Cage | null;
  stay: StayCharge | null;
};

export const CHECK_IN_QUERY_KEY = ["check-in"] as const;

export const NOT_CHECK_IN_STEP_MESSAGE = "Lịch này không còn ở bước tiếp nhận.";

// Cùng mốc mở tiếp nhận với CheckInService. Giờ hết giữ chỗ do backend quyết định.
const EARLY_CHECK_IN_MS = 60 * 60_000;

export function getCheckInOpensAt(startAt: AppointmentDetail["slotStart"]) {
  const start = startAt ? Date.parse(startAt) : NaN;
  return Number.isFinite(start) ? start - EARLY_CHECK_IN_MS : null;
}

export type CheckInPanel =
  | { kind: "form" }
  | { kind: "pending"; confirmation: CostConfirmation }
  | { kind: "recorded"; actualWeightKg: number | null }
  | { kind: "unavailable" };

export function getCheckInPanel(appointment: AppointmentDetail): CheckInPanel {
  const confirmation = appointment.pendingCostConfirmation;
  if (isAwaitingCostAnswer(appointment) && confirmation != null && (confirmation.status ?? "Pending") === "Pending") {
    return { kind: "pending", confirmation };
  }

  const actualWeightKg = appointment.actualWeightKg ?? null;
  if (appointment.type === "Spa") {
    if (appointment.status === "Confirmed") return { kind: "form" };
    if (appointment.status === "Received") return { kind: "recorded", actualWeightKg };
    return { kind: "unavailable" };
  }
  // Lịch lưu trú: bước đối chiếu cân nặng hoàn thành khi đã có actualWeightKg.
  if (appointment.status !== "Confirmed") return { kind: "unavailable" };
  return actualWeightKg === null ? { kind: "form" } : { kind: "recorded", actualWeightKg };
}

// Lịch đang chờ khách trả lời chi phí mới: spa Đã tiếp nhận, lưu trú Đã xác nhận.
function isAwaitingCostAnswer(appointment: AppointmentDetail) {
  return (
    (appointment.type === "Spa" && appointment.status === "Received") ||
    (appointment.type === "Hotel" && appointment.status === "Confirmed")
  );
}

// Đơn giá mỗi đêm của nhóm kích cỡ đang áp dụng của lịch; null khi bảng giá chưa tải hoặc không có dòng phù hợp.
export function findStayRate(pricing: HotelPricing | undefined, species: Species, sizeGroup: SizeGroup): StayRate | null {
  const row = pricing?.pricing.find((item) => item.species === species && item.sizeGroup === sizeGroup);
  return row ? { pricePerNight: row.pricePerNight, foodPerNight: row.foodPerNight } : null;
}

// Khoản tiền lưu trú (kind = Stay) trong các khoản thanh toán của lịch; null khi lịch chưa có khoản này.
export function buildStayCharge(payments: Payment[], rate: StayRate | null): StayCharge | null {
  const payment = payments.find((item) => item.kind === "Stay");
  return payment ? { payment, rate } : null;
}

// Giây còn lại tới expiresAt (làm tròn lên và không âm).
export function getRemainingSeconds(expiresAt: string, nowMs = Date.now()) {
  return Math.max(0, Math.ceil((Date.parse(expiresAt) - nowMs) / 1000));
}

export type WeightOutcome = {
  weightCheck: WeightCheck;
  actualWeightKg: number;
  declaredWeightKg: number;
  previousSizeGroup: SizeGroup;
};

export type WeightNotice = {
  tone: "success" | "neutral";
  icon: IconName;
  title: string;
  body: string;
};

// Thông báo kết quả OK và PRICE_DECREASED (NEEDS_CONFIRMATION hiển thị ở khối cảnh báo riêng).
export function describeWeightOutcome(outcome: WeightOutcome, isSpa: boolean): WeightNotice | null {
  const { weightCheck, actualWeightKg, declaredWeightKg, previousSizeGroup } = outcome;
  if (weightCheck.result === "OK") {
    return {
      tone: "success",
      icon: "check-circle",
      title: "Trong ngưỡng dung sai, chi phí không đổi",
      body: `Chênh ${formatWeightDifference(actualWeightKg, declaredWeightKg)}, vẫn thuộc nhóm ${SIZE_GROUP_LABELS[previousSizeGroup]}. Hồ sơ cập nhật cân nặng ${formatKg(actualWeightKg)}.`,
    };
  }
  if (weightCheck.result === "PRICE_DECREASED" && weightCheck.newSizeGroup && weightCheck.oldAmount !== undefined && weightCheck.newAmount !== undefined) {
    const amounts = `Chi phí giảm từ ${formatMoney(weightCheck.oldAmount)} xuống ${formatMoney(weightCheck.newAmount)}.`;
    return {
      tone: "neutral",
      icon: "scale",
      title: `Cân nặng giảm, xuống nhóm ${SIZE_GROUP_LABELS[weightCheck.newSizeGroup]}`,
      body: `Hồ sơ cập nhật ${formatKg(actualWeightKg)}. ${amounts}${isSpa ? " Khung giờ giữ nguyên." : ""}`,
    };
  }
  return null;
}

export function isConflictError(error: unknown) {
  return toApiError(error).status === 409;
}

export function isCostConfirmationPendingError(error: unknown) {
  const { status, code } = toApiError(error);
  return status === 409 && code === "COST_CONFIRMATION_PENDING";
}

export function isNotFoundError(error: unknown) {
  return toApiError(error).status === 404;
}

export const WEIGHT_STEP_LOCK_REASON = "Cần đối chiếu cân nặng trước.";
export const COST_PENDING_LOCK_REASON = "Đang chờ khách xác nhận chi phí mới.";
export const STAY_UNPAID_LOCK_REASON = "Cần thu tiền lưu trú trước khi tiếp nhận.";
export const STAY_MISSING_LOCK_REASON = "Lịch này chưa có khoản tiền lưu trú để thu, chưa thể tiếp nhận.";

export type HotelCheckInGate = { ready: true } | { ready: false; reason: string };

export function getCheckInOpensAt(appointment: AppointmentDetail): number | null {
  const scheduled = appointment.type === "Spa" ? appointment.slotStart : appointment.plannedCheckIn;
  const startsAt = scheduled ? Date.parse(scheduled) : NaN;
  return Number.isFinite(startsAt) ? startsAt - 60 * 60_000 : null;
}

export function getCheckInTimeIssue(opensAt: number | null, nowMs = Date.now()): string | null {
  if (opensAt === null) return "Chưa xác định được giờ tiếp nhận dự kiến của lịch.";
  if (nowMs >= opensAt) return null;
  const time = new Date(opensAt).toISOString();
  return `Có thể tiếp nhận từ ${formatTime(time)} ngày ${formatDate(time)} (sớm nhất 60 phút trước giờ hẹn).`;
}

export function getHotelCageIssue({ appointment, pet, cage }: CheckInData): string | null {
  if (!appointment.cageId) return "Lịch chưa được gán chuồng.";
  if (!cage || cage.cageId !== appointment.cageId) return "Chưa xác minh được chuồng đã gán cho lịch này.";
  if (!cage.isActive) return `Chuồng ${cage.code} đã ngừng sử dụng.`;
  if (cage.occupant) return `Chuồng ${cage.code} đang chứa ${cage.occupant.petName}.`;
  if (cage.species !== pet.species || cage.sizeGroup !== appointment.sizeGroup) {
    const configured = `${SPECIES_LABELS[cage.species].toLocaleLowerCase("vi-VN")} nhóm ${SIZE_GROUP_LABELS[cage.sizeGroup]}`;
    const required = `${SPECIES_LABELS[pet.species].toLocaleLowerCase("vi-VN")} nhóm ${SIZE_GROUP_LABELS[appointment.sizeGroup]}`;
    return `Chuồng ${cage.code} dành cho ${configured}. Lịch của ${pet.name} cần chuồng cho ${required}.`;
  }
  return null;
}

// Điều kiện bật nút "Xác nhận tiếp nhận" của lịch lưu trú; lý do hiển thị là điều kiện đầu tiên chưa đạt.
export function getHotelCheckInGate(data: CheckInData, nowMs = Date.now()): HotelCheckInGate {
  if (data.appointment.type !== "Hotel") return { ready: false, reason: NOT_CHECK_IN_STEP_MESSAGE };
  const panel = getCheckInPanel(data.appointment);
  if (panel.kind === "unavailable") return NOT_CHECK_IN_STEP_MESSAGE;
  if (panel.kind === "pending") return COST_PENDING_LOCK_REASON;
  if (panel.kind === "form") return WEIGHT_STEP_LOCK_REASON;
  return getHotelCageIssue(data);
}

export function getHotelCheckInGate(data: CheckInData, now = Date.now()): HotelCheckInGate {
  const blockReason = getHotelStayPaymentBlockReason(data);
  if (blockReason) return { ready: false, reason: blockReason };
  if (data.stay === null) return { ready: false, reason: STAY_MISSING_LOCK_REASON };
  if (data.stay.payment.status !== "Paid") return { ready: false, reason: STAY_UNPAID_LOCK_REASON };
  const timeIssue = getCheckInTimeIssue(getCheckInOpensAt(data.appointment), nowMs);
  if (timeIssue) return { ready: false, reason: timeIssue };
  return { ready: true };
}

// "2 đêm × (100.000đ + 25.000đ)"; null khi lịch chưa có đủ mốc nhận và trả dự kiến.
export function describeStayFormula(appointment: AppointmentDetail, stay: StayCharge): string | null {
  if (!appointment.plannedCheckIn || !appointment.plannedCheckOut) return null;
  if (stay.rate === null) return null;
  const nights = countNights(appointment.plannedCheckIn, appointment.plannedCheckOut);
  return formatCurrentStayRate(nights, stay.rate, stay.payment.amount);
}

// "08/11, tiền mặt"; null khi khoản chưa có ngày thu lẫn phương thức.
export function describeStayPaid(payment: Payment): string | null {
  const parts: string[] = [];
  if (payment.paidAt) parts.push(formatShortDate(payment.paidAt));
  if (payment.method) parts.push(PAYMENT_METHOD_LABELS[payment.method].toLocaleLowerCase("vi-VN"));
  return parts.length > 0 ? parts.join(", ") : null;
}

export function isPaymentNotDueError(error: unknown) {
  const { status, code } = toApiError(error);
  return status === 409 && code === "PAYMENT_NOT_DUE";
}
