import type { ConfigUpdate, NumericConfigKey, SystemConfig } from "@/lib/api/endpoints/management-settings";

type NumberField = { key: NumericConfigKey; label: string; min?: number; max?: number };

export const CONFIG_GROUPS = {
  booking: { label: "Đặt lịch và giữ chỗ", fields: [
    { key: "Booking.ChangeCancelDeadlineMinutes", label: "Hạn tự đổi, hủy trước giờ hẹn (phút)", min: 60, max: 120 },
    { key: "Booking.HoldMinutes", label: "Giữ chỗ sau giờ hẹn (phút)" },
    { key: "Booking.BufferMinutes", label: "Dọn dẹp giữa hai lịch spa (phút)", min: 15, max: 20 },
    { key: "Suggest.LookbackDays", label: "Khoảng xem lịch khi đề xuất nhân viên (ngày)" },
    { key: "Photo.ValidityDays", label: "Hiệu lực ảnh trước chăm sóc (ngày)" },
  ] },
  noshow: { label: "Vắng mặt và khóa", fields: [
    { key: "NoShow.LockThreshold", label: "Khóa khi vắng mặt quá (lần)" },
    { key: "NoShow.WindowDays", label: "Số ngày gần nhất dùng để đếm" },
  ] },
  weight: { label: "Cân nặng và kích cỡ", fields: [
    { key: "CostConfirm.TimeoutMinutes", label: "Thời hạn khách xác nhận chi phí mới (phút)" },
  ] },
  hotel: { label: "Lưu trú", fields: [
    { key: "Hotel.LateGraceMinutes", label: "Thời gian miễn phí sau giờ trả (phút)" },
    { key: "Hotel.LateBlockMinutes", label: "Độ dài mỗi kỳ tính phí (phút)" },
  ] },
} satisfies Record<string, { label: string; fields: NumberField[] }>;

export type ConfigGroup = keyof typeof CONFIG_GROUPS;

export function getNumberFields(group: ConfigGroup): readonly NumberField[] {
  return CONFIG_GROUPS[group].fields;
}

export function getConfigGroup(value: string | null): ConfigGroup {
  return value && Object.hasOwn(CONFIG_GROUPS, value) ? value as ConfigGroup : "booking";
}

export function buildConfigUpdate(group: ConfigGroup, saved: SystemConfig, data: FormData):
  { update: ConfigUpdate } | { error: string } {
  const settings: NonNullable<ConfigUpdate["settings"]> = {};
  for (const { key, label, min = 1, max = 2_147_483_647 } of getNumberFields(group)) {
    const value = readNumber(data, key);
    if (!Number.isInteger(value) || value < min || value > max) {
      return { error: `${label}: nhập số nguyên từ ${min} đến ${max}.` };
    }
    if (value !== saved.settings[key]) settings[key] = value;
  }

  if (group === "booking") {
    const slots = String(data.get("slots") ?? "").trim().split(/[\s,]+/);
    if (slots.some((slot, index) => !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(slot) ||
      (index > 0 && slot <= slots[index - 1]))) {
      return { error: "Nhập ít nhất một mốc giờ HH:mm, theo thứ tự tăng dần và không trùng." };
    }
    if (slots.join(",") !== saved.settings["Booking.SlotTimes"].join(",")) settings["Booking.SlotTimes"] = slots;
  }

  const update: ConfigUpdate = Object.keys(settings).length ? { settings } : {};
  if (group !== "weight") return { update };

  const sizeRules: SystemConfig["sizeRules"] = [];
  for (const [index, row] of saved.sizeRules.entries()) {
    const smallUpper = readNumber(data, `small-${index}`);
    const mediumUpper = row.species === "GuineaPig" ? null : readNumber(data, `medium-${index}`);
    if (!Number.isFinite(smallUpper) || smallUpper <= 0 ||
      (mediumUpper !== null && (!Number.isFinite(mediumUpper) || mediumUpper <= smallUpper))) {
      return { error: "Mốc kích cỡ phải lớn hơn 0 và tăng dần từ Nhỏ đến Vừa." };
    }
    if (row.smallUpper !== smallUpper || row.mediumUpper !== mediumUpper) sizeRules.push({ ...row, smallUpper, mediumUpper });
  }

  const weightTolerances: SystemConfig["weightTolerances"] = [];
  for (const [index, row] of saved.weightTolerances.entries()) {
    const toleranceKg = readNumber(data, `tolerance-${index}`);
    if (!Number.isFinite(toleranceKg) || toleranceKg < 0) return { error: "Ngưỡng dung sai phải từ 0 kg trở lên." };
    if (row.toleranceKg !== toleranceKg) weightTolerances.push({ ...row, toleranceKg });
  }
  if (sizeRules.length) update.sizeRules = sizeRules;
  if (weightTolerances.length) update.weightTolerances = weightTolerances;
  return { update };
}

function readNumber(data: FormData, name: string) {
  const value = data.get(name);
  return typeof value === "string" && value.trim() !== "" ? Number(value) : NaN;
}
