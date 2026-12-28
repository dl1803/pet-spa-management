import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { readAllPages } from "@/lib/pagination";
import { collectionHold } from "@/features/payments/collection";
import { getAppointment, listAppointments } from "@/lib/api/endpoints/appointments";
import { listAppointmentPayments, listPayments, payAtCounter, type ListPaymentsParams } from "@/lib/api/endpoints/payments";
import type { AppointmentDetail, CounterPaymentRequest, Payment } from "@/lib/api/types";

export const paymentKeys = {
  all: ["payments"] as const,
  list: (params: ListPaymentsParams) => ["payments", "list", params] as const,
  appointment: (appointmentId: string) => ["payments", "appointment", appointmentId] as const,
};

export const UNPAID_SUMMARY_PAGE_SIZE = 100;
export const unpaidKey = ["payments", "unpaid-summary"] as const;

// Đối chiếu theo lô, dừng khi đã tìm đủ lịch. Chỉ chi tiết lưu trú mới có cờ chờ xác nhận chi phí.
export async function collectiblePaymentIds(payments: Payment[], signal?: AbortSignal) {
  const remaining = new Set(payments.map(item => item.appointmentId));
  const appointments = new Map<string, AppointmentDetail>();
  for (let page = 1; remaining.size; page++) {
    const result = await listAppointments({ page, pageSize: 100 }, signal);
    for (const item of result.items) {
      if (!remaining.delete(item.appointmentId)) continue;
      const checkCost = item.type === "Hotel" && item.status === "Confirmed";
      appointments.set(item.appointmentId, checkCost ? await getAppointment(item.appointmentId, signal) : item);
    }
    if (!result.items.length || page * result.pageSize >= result.total) break;
  }
  const ids = new Set<string>();
  for (const payment of payments) {
    const appointment = appointments.get(payment.appointmentId);
    if (appointment && payment.status === "Unpaid" && !collectionHold(payment, appointment)) ids.add(payment.paymentId);
  }
  return ids;
}

// MW-10 vùng 3: một trang danh sách theo bộ lọc trên URL. Giữ trang cũ trong lúc tải trang mới để bảng và phân trang không nhấp nháy.
export function usePayments(params: ListPaymentsParams) {
  return useQuery({
    queryKey: paymentKeys.list(params),
    queryFn: () => listPayments(params),
    placeholderData: keepPreviousData,
  });
}

export function useAppointmentPayments(appointmentId: string, enabled: boolean, poll = false) {
  return useQuery({
    queryKey: paymentKeys.appointment(appointmentId),
    queryFn: () => listAppointmentPayments(appointmentId),
    enabled,
    staleTime: poll ? 15_000 : 0,
    refetchInterval: poll ? 30_000 : false,
    refetchIntervalInBackground: false,
  });
}

export function useUnpaidPayments() {
  return useQuery({
    queryKey: unpaidKey,
    refetchInterval: 60_000,
    retry: 1,
    queryFn: async ({ signal }) => {
      const page = await readAllPages(page => listPayments({ status: "Unpaid", page, pageSize: UNPAID_SUMMARY_PAGE_SIZE }, signal));
      const collectibleIds = await collectiblePaymentIds(page.items, signal);
      return { ...page, collectibleIds };
    },
  });
}

// Làm mới mọi danh sách thanh toán từ server trước khi mutation báo xong, kể cả khi lỗi (404/409 nghĩa là khoản đã đổi),
// để màn hình luôn hiển thị kết quả server (Frontend-Architecture 5.1).
function useRefreshPayments() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: paymentKeys.all });
}

export function useRecordCounterPayment() {
  const refreshPayments = useRefreshPayments();
  return useMutation({
    mutationFn: (params: { paymentId: string; request: CounterPaymentRequest }) =>
      payAtCounter(params.paymentId, params.request),
    onSettled: refreshPayments,
  });
}
