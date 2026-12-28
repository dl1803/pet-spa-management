import assert from "node:assert/strict";
import test from "node:test";
import { configValues, buildUpdate, parseGroup } from "../features/config/config.ts";
import { loadShifts, validateShift, weekStart } from "../features/work-shifts/work-shifts.ts";
import { apiClient } from "../lib/api/client.ts";
import { readAllPages } from "../lib/pagination.ts";

test("Cấu hình chỉ gửi giá trị thay đổi, khóa phí trễ và kiểm tra thứ tự mốc giờ", () => {
  const config = { settings: { "Booking.SlotTimes": ["09:00", "11:00"], "Booking.BufferMinutes": 15,
    "Hotel.LateGraceMinutes": 20, "Hotel.LateFeePerBlock": 20000 }, sizeRules: [], weightTolerances: [] };
  const draft = configValues("booking", config);
  assert.deepEqual(buildUpdate("booking", config, draft).update, {});
  assert.deepEqual(buildUpdate("booking", config, { ...draft, "Booking.BufferMinutes":"18" }).update, { settings: {"Booking.BufferMinutes":18} });
  assert.ok(buildUpdate("booking", config, { ...draft, "Booking.BufferMinutes":"22" }).error);
  assert.ok(buildUpdate("booking", config, { ...draft, "Booking.SlotTimes":"09:00, 09:00" }).error);
  assert.ok(!("Hotel.LateFeePerBlock" in configValues("hotel", config)));
  assert.equal(parseGroup("unknown"), "booking");
});

test("Cấu hình kích cỡ và dung sai kiểm tra số, chuột lang chỉ có hai nhóm", () => {
  const config = {settings:{}, sizeRules:[{species:"GuineaPig",criterion:"Weight",smallUpper:0.8,mediumUpper:null}],
    weightTolerances:[{species:"GuineaPig",fromGroup:"Small",toGroup:"Large",toleranceKg:0.1}]};
  const draft = configValues("weight",config);
  assert.equal(draft["medium-0"],undefined);
  assert.ok(buildUpdate("weight",config,{...draft,"tolerance-0":"-1"}).error);
  assert.deepEqual(buildUpdate("weight",config,{...draft,"small-0":"0.9"}).update.sizeRules,
    [{...config.sizeRules[0],smallUpper:0.9}]);
});

test("Ca qua nửa đêm, tuần chứa ngày và truy vấn đúng khoảng nửa mở ở UTC+7", async () => {
  assert.equal(weekStart("2026-12-06","2026-12-08"),"2026-11-30");
  assert.equal(weekStart("2026-02-30","2026-12-08"),"2026-12-07");
  assert.equal(validateShift("staff","2026-12-06","23:00","02:00","2026-12-07"),null);
  assert.ok(validateShift("staff","2026-12-06","23:00","02:00"));
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
  Object.defineProperty(globalThis, "window", { configurable: true, value: {} });
  const original = apiClient.defaults.adapter;
  const before = apiClient.defaults.baseURL;
  const calls = [];
  try {
    apiClient.defaults.baseURL = "http://localhost:5000/api/v1";
    apiClient.defaults.adapter = async (request) => {
      calls.push(request.params);
      const page = request.params.page;
      return {status:200,statusText:"OK",config:request,headers:{},data:{items: page === 1 ? Array(100).fill({}) : [{}],
        page,pageSize:100,total:101}};
    };
    const shifts = await loadShifts("2026-12-06",1);
    assert.equal(shifts.length,101);
    assert.deepEqual(calls.map(p=>[p.from,p.to,p.pageSize,p.page]),[
      ["2026-12-06T00:00:00+07:00","2026-12-07T00:00:00+07:00",100,1],
      ["2026-12-06T00:00:00+07:00","2026-12-07T00:00:00+07:00",100,2],
    ]);
  } finally {
    apiClient.defaults.adapter = original;
    apiClient.defaults.baseURL=before;
    if (originalWindow) Object.defineProperty(globalThis, "window", originalWindow);
    else delete globalThis.window;
  }
});

test("Các danh sách lọc ở web ghép đủ trang và dừng ở trang ngắn khi dữ liệu thay đổi", async () => {
  const result = await readAllPages(async page => ({ page, pageSize:2, total:6, items:page === 1 ? ["a","b"] : ["c"] }));
  assert.deepEqual(result.items,["a","b","c"]);
});

test("Sao chép tuần chỉ lấy ca bắt đầu trong tuần nguồn và không đè ca hiện tại", async () => {
  const { planShiftCopies } = await import("../features/work-shifts/work-shifts.ts");
  const shift = (id, staffId, start, end) => ({ shiftId: id, staffId, shiftStart: start + "+07:00", shiftEnd: end + "+07:00" });
  const source = [
    shift("prior", "a", "2026-12-20T22:00", "2026-12-21T02:00"),
    shift("shift", "a", "2026-12-21T09:00", "2026-12-21T12:00"),
    shift("off", "b", "2026-12-22T09:00", "2026-12-22T12:00"),
    shift("overnight", "a", "2026-12-27T22:00", "2026-12-28T02:00"),
  ];
  const target = [
    shift("existing", "a", "2026-12-28T11:00", "2026-12-28T13:00"),
    shift("adjacent", "a", "2027-01-03T16:00", "2027-01-03T22:00"),
  ];
  const result = planShiftCopies("2026-12-28", source, target, new Set(["a"]));
  assert.deepEqual(result.map((entry) => entry.skip), ["Trùng ca", "Đã ngừng làm", null]);
  assert.equal(Date.parse(result[2].shiftEnd), Date.parse("2027-01-04T02:00+07:00"));
});
