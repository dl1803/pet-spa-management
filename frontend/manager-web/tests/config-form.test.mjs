import assert from "node:assert/strict";
import test from "node:test";
import { buildConfigUpdate } from "../features/config/config-form.ts";

function form(fields) {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, String(value));
  return data;
}

test("config chỉ gửi thiết lập đã sửa thuộc nhóm đang mở", () => {
  const saved = { settings: { "Hotel.LateGraceMinutes": 30, "Hotel.LateBlockMinutes": 60, "Hotel.LateFeePerBlock": 50000 } };
  const data = form({ "Hotel.LateGraceMinutes": 45, "Hotel.LateBlockMinutes": 60, "Hotel.LateFeePerBlock": 1 });
  assert.deepEqual(buildConfigUpdate("hotel", saved, data), { update: { settings: { "Hotel.LateGraceMinutes": 45 } } });
});

test("config từ chối mốc trùng và giới hạn phút sai trước khi lưu", () => {
  const settings = {
    "Booking.ChangeCancelDeadlineMinutes": 60, "Booking.HoldMinutes": 15, "Booking.BufferMinutes": 15,
    "Suggest.LookbackDays": 30, "Photo.ValidityDays": 7,
  };
  const saved = { settings: { ...settings, "Booking.SlotTimes": ["09:00", "10:00"] } };
  assert.match(buildConfigUpdate("booking", saved, form({ ...settings, slots: "09:00, 09:00" })).error, /tăng dần/);
  assert.match(buildConfigUpdate("booking", saved, form({
    ...settings, "Booking.BufferMinutes": 21, slots: "09:00, 10:00",
  })).error, /15 đến 20/);
  assert.deepEqual(buildConfigUpdate("booking", saved, form({ ...settings, slots: "09:00, 10:00" })), { update: {} });
});

test("config gửi dòng cân nặng thay đổi và giữ mediumUpper null cho chuột lang", () => {
  const saved = {
    settings: { "CostConfirm.TimeoutMinutes": 30 },
    sizeRules: [{ species: "GuineaPig", criterion: "Weight", smallUpper: 0.8, mediumUpper: null }],
    weightTolerances: [{ species: "GuineaPig", fromGroup: "Small", toGroup: "Large", toleranceKg: 0.1 }],
  };
  const data = form({ "CostConfirm.TimeoutMinutes": 30, "small-0": 0.9, "tolerance-0": 0.1 });
  assert.deepEqual(buildConfigUpdate("weight", saved, data), { update: { sizeRules: [{ ...saved.sizeRules[0], smallUpper: 0.9 }] } });
  data.set("tolerance-0", "-1");
  assert.match(buildConfigUpdate("weight", saved, data).error, /từ 0/);
});
