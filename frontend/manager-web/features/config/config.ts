import type { ConfigUpdate, NumericConfigKey, SystemConfig } from "@/lib/api/endpoints/management-settings";

export const groups = {
  booking: "Đặt lịch và giữ chỗ",
  noshow: "Vắng mặt và khóa",
  weight: "Cân nặng và kích cỡ",
  hotel: "Lưu trú",
} as const;
export type Group = keyof typeof groups;

export function parseGroup(value: string | null): Group {
  return value && Object.hasOwn(groups, value) ? value as Group : "booking";
}

type NumericField = { key: NumericConfigKey; label: string; min: number; max?: number };
export const fields: Record<Group, NumericField[]> = {
  booking: [
    { key: "Booking.ChangeCancelDeadlineMinutes", label: "Hạn tự đổi hoặc hủy trước giờ hẹn (phút)", min: 60, max: 120 },
    { key: "Booking.HoldMinutes", label: "Giữ chỗ sau giờ hẹn (phút)", min: 1 },
    { key: "Booking.BufferMinutes", label: "Dọn dẹp sau mỗi lịch spa (phút)", min: 15, max: 20 },
    { key: "Suggest.LookbackDays", label: "Số ngày tính khi đề xuất nhân viên", min: 1 },
    { key: "Photo.ValidityDays", label: "Ảnh trước chăm sóc hợp lệ trong (ngày)", min: 1 },
  ],
  noshow: [
    { key: "NoShow.LockThreshold", label: "Khóa khi số lần vắng mặt vượt quá", min: 1 },
    { key: "NoShow.WindowDays", label: "Số ngày gần nhất để xét vắng mặt", min: 1 },
  ],
  weight: [{ key: "CostConfirm.TimeoutMinutes", label: "Thời hạn khách xác nhận chi phí mới (phút)", min: 1 }],
  hotel: [
    { key: "Hotel.LateGraceMinutes", label: "Miễn phí trễ (phút)", min: 1 },
    { key: "Hotel.LateBlockMinutes", label: "Thời lượng mỗi lần phạt (phút)", min: 1 },
  ],
};

export type Draft = Record<string, string>;
export function configValues(group: Group, config: SystemConfig) {
  const draft: Draft = {};
  for (const { key } of fields[group]) {
    if (typeof config.settings[key] === "number") draft[key] = String(config.settings[key]);
  }
  if (group === "booking" && Array.isArray(config.settings["Booking.SlotTimes"])) {
    draft["Booking.SlotTimes"] = config.settings["Booking.SlotTimes"].join(", ");
  }
  if (group === "weight") {
    config.sizeRules.forEach((row, index) => {
      draft["small-" + index] = String(row.smallUpper);
      if (row.species !== "GuineaPig" && row.mediumUpper != null) draft["medium-" + index] = String(row.mediumUpper);
    });
    config.weightTolerances.forEach((row, index) => { draft["tolerance-" + index] = String(row.toleranceKg); });
  }
  return draft;
}

export function buildUpdate(group: Group, config: SystemConfig, values: Draft): { error: string | null; update: ConfigUpdate } {
  const original = configValues(group, config);
  const update: ConfigUpdate = {};
  const settings: NonNullable<ConfigUpdate["settings"]> = {};
  function invalid(error: string) { return { error, update: {} }; }
  for (const field of fields[group]) {
    if (!(field.key in original) || values[field.key] === original[field.key]) continue;
    const number = Number(values[field.key]);
    const max = field.max ?? 2_147_483_647;
    if (!Number.isInteger(number) || number < field.min || number > max) {
      return invalid(`${field.label} phải là số nguyên từ ${field.min} đến ${max}.`);
    }
    if (number !== config.settings[field.key]) settings[field.key] = number;
  }
  const slotKey = "Booking.SlotTimes";
  if (slotKey in original && values[slotKey] !== original[slotKey]) {
    const slots = values[slotKey].trim().split(/[\s,]+/);
    if (slots.some((s, i) => !/^([01]\d|2[0-3]):[0-5]\d$/.test(s) || (i > 0 && s <= slots[i - 1]))) {
      return invalid("Các mốc giờ phải theo định dạng HH:mm, tăng dần và không trùng.");
    }
    if (slots.join(",") !== config.settings[slotKey].join(",")) settings[slotKey] = slots;
  }
  if (Object.keys(settings).length) update.settings = settings;
  if (group === "weight") {
    const read = (key: string) => values[key]?.trim() ? Number(values[key]) : NaN;
    for (const [i, rule] of config.sizeRules.entries()) {
      const smallUpper = read("small-" + i);
      const mediumUpper = "medium-" + i in original ? read("medium-" + i) : rule.mediumUpper;
      if (smallUpper === rule.smallUpper && mediumUpper === rule.mediumUpper) continue;
      if (!Number.isFinite(smallUpper) || smallUpper <= 0 ||
        (mediumUpper != null && (!Number.isFinite(mediumUpper) || mediumUpper <= smallUpper))) {
        return invalid("Mốc kích cỡ phải lớn hơn 0 và tăng dần từ Nhỏ đến Vừa.");
      }
      (update.sizeRules ??= []).push({ ...rule, smallUpper, mediumUpper });
    }
    for (const [i, rule] of config.weightTolerances.entries()) {
      const toleranceKg = read("tolerance-" + i);
      if (toleranceKg === rule.toleranceKg) continue;
      if (!Number.isFinite(toleranceKg) || toleranceKg < 0) {
        return invalid("Dung sai cân nặng phải từ 0 kg trở lên.");
      }
      (update.weightTolerances ??= []).push({ ...rule, toleranceKg });
    }
  }
  return { error: null, update };
}
