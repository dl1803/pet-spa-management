import assert from "node:assert/strict";
import test from "node:test";
import {
  FORM_MESSAGES,
  createCounterFormValues,
  isCounterMethod,
  parseMoneyInput,
  toCounterPaymentRequest,
  validateReceivedAmount,
} from "../features/payments/forms.ts";

test("parseMoneyInput: chấp nhận dấu phân nhóm hàng nghìn và từ chối nhóm sai hoặc số thập phân", () => {
  assert.equal(parseMoneyInput("250.000"), 250000);
  assert.equal(parseMoneyInput("250,000"), 250000);
  assert.equal(parseMoneyInput("1,250,000"), 1250000);
  assert.equal(parseMoneyInput(" 250000 "), 250000);
  assert.equal(parseMoneyInput("1 250 000"), 1250000);
  assert.equal(parseMoneyInput("0"), 0);
  for (const text of ["", " ", "abc", "-1", "250,5", "250.5", "250,,000", "1.250,000", "25a0", "1e3"]) {
    assert.equal(parseMoneyInput(text), null, text);
  }
  assert.equal(parseMoneyInput("999999999999"), 999999999999);
  assert.equal(parseMoneyInput("1000000000000"), null);
  assert.equal(parseMoneyInput("1,000,000,000,000"), null);
});

test("createCounterFormValues: mặc định tiền mặt, số tiền thực nhận bằng số tiền phải trả, có dấu chấm ngăn nghìn", () => {
  assert.deepEqual(createCounterFormValues(250000), { method: "Cash", receivedAmount: "250.000" });
  assert.deepEqual(createCounterFormValues(0), { method: "Cash", receivedAmount: "0" });
});

test("validateReceivedAmount: trống, sai định dạng, thiếu tiền bị chặn; bằng hoặc hơn thì hợp lệ", () => {
  const validate = validateReceivedAmount(250000);
  assert.equal(validate(""), FORM_MESSAGES.receivedAmountRequired);
  assert.equal(validate("   "), FORM_MESSAGES.receivedAmountRequired);
  assert.equal(validate("abc"), FORM_MESSAGES.receivedAmountInvalid);
  assert.equal(validate("249.999"), FORM_MESSAGES.receivedAmountInsufficient);
  assert.equal(validate("0"), FORM_MESSAGES.receivedAmountInsufficient);
  assert.equal(validate("250.000"), true);
  assert.equal(validate("250,000"), true);
  assert.equal(validate("250000"), true);
  assert.equal(validate("300.000"), true);
  assert.equal(FORM_MESSAGES.receivedAmountInsufficient, "Số tiền chưa đủ, chưa thể ghi nhận đã thanh toán.");
});

test("khoản 0đ: số tiền thực nhận 0 vẫn hợp lệ", () => {
  assert.equal(validateReceivedAmount(0)("0"), true);
});

test("toCounterPaymentRequest: chỉ gửi method và receivedAmount dạng số, không gửi amount", () => {
  const request = toCounterPaymentRequest({ method: "BankQR", receivedAmount: "500,000" }, 300000);
  assert.deepEqual(request, { method: "BankQR", receivedAmount: 300000 });
  assert.deepEqual(Object.keys(request).sort(), ["method", "receivedAmount"]);
  assert.throws(() => toCounterPaymentRequest({ method: "Cash", receivedAmount: "abc" }, 300000));
});

test("isCounterMethod: chỉ Cash và BankQR; Online do cổng thanh toán đặt nên không được chọn ở quầy", () => {
  assert.equal(isCounterMethod("Cash"), true);
  assert.equal(isCounterMethod("BankQR"), true);
  assert.equal(isCounterMethod("Online"), false);
  assert.equal(isCounterMethod(""), false);
});

test("Excel giữ số tiền dạng số, trạng thái và giờ thu theo múi giờ cửa hàng", async () => {
  const { paymentSheet } = await import("../features/payments/export.ts");
  const rows = paymentSheet([{ appointmentId: "abcde123-4567", paymentId: "p1", kind: "Spa",
    amount: 120000, status: "Paid", method: "Cash", paidAt: "2026-12-23T19:00:00Z" }]);
  assert.equal(rows.length, 2);
  assert.deepEqual(rows[1].slice(2), [120000, "Đã thanh toán", "Tiền mặt", "24/12/2026", "02:00", "p1"]);
});
