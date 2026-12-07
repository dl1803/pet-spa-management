import assert from "node:assert/strict";
import test from "node:test";
import { buildUpdate } from "../features/config/config.ts";

function form(fields) {
  return Object.fromEntries(Object.entries(fields).map(([key, value]) => [key, String(value)]));
}

test("config chỉ gửi thiết lập đã sửa thuộc nhóm đang mở", () => {
  const saved = { settings: { "Hotel.LateGraceMinutes": 30, "Hotel.LateBlockMinutes": 60, "Hotel.LateFeePerBlock": 50000 } };
  const data = form({ "Hotel.LateGraceMinutes": 45, "Hotel.LateBlockMinutes": 60, "Hotel.LateFeePerBlock": 1 });
  assert.deepEqual(buildUpdate("hotel", saved, data), { error: null, update: { settings: { "Hotel.LateGraceMinutes": 45 } } });
});

test("config từ chối mốc trùng và giới hạn phút sai trước khi lưu", () => {
  const settings = {
    "Booking.ChangeCancelDeadlineMinutes": 60, "Booking.HoldMinutes": 15, "Booking.BufferMinutes": 15,
    "Suggest.LookbackDays": 30, "Photo.ValidityDays": 7,
  };
  const saved = { settings: { ...settings, "Booking.SlotTimes": ["09:00", "10:00"] } };
  assert.match(buildUpdate("booking", saved, form({ ...settings, "Booking.SlotTimes": "09:00, 09:00" })).error, /tăng dần/);
  assert.match(buildUpdate("booking", saved, form({
    ...settings, "Booking.BufferMinutes": 21, "Booking.SlotTimes": "09:00, 10:00",
  })).error, /15 đến 20/);
  assert.deepEqual(buildUpdate("booking", saved, form({ ...settings, "Booking.SlotTimes": "09:00 10:00" })), { error: null, update: {} });
});

test("config gửi dòng cân nặng thay đổi và giữ mediumUpper null cho chuột lang", () => {
  const saved = {
    settings: { "CostConfirm.TimeoutMinutes": 30 },
    sizeRules: [{ species: "GuineaPig", criterion: "Weight", smallUpper: 0.8, mediumUpper: null },
      { species: "Dog", criterion: "Weight", smallUpper: 5, mediumUpper: 15 }],
    weightTolerances: [{ species: "GuineaPig", fromGroup: "Small", toGroup: "Large", toleranceKg: 0.1 }],
  };
  const data = form({ "CostConfirm.TimeoutMinutes": 30, "small-0": 0.9, "small-1": 5, "medium-1": 15, "tolerance-0": 0.1 });
  assert.deepEqual(buildUpdate("weight", saved, data), { error: null, update: { sizeRules: [{ ...saved.sizeRules[0], smallUpper: 0.9 }] } });
  data["tolerance-0"] = "-1";
  assert.match(buildUpdate("weight", saved, data).error, /từ 0/);
});
