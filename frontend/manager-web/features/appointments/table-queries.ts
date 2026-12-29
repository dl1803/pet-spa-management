import { useQuery } from "@tanstack/react-query";
import { getAppointment } from "@/lib/api/endpoints/appointments";
import { listAppointmentPayments, listPayments } from "@/lib/api/endpoints/payments";
import type { Appointment, PaymentPage } from "@/lib/api/types";
import { appointmentKeys } from "@/lib/queries/appointments";
import { paymentKeys } from "@/lib/queries/payments";
import { mayHaveAppointmentPayments, needsAppointmentDetail } from "./list";

// Các dòng cùng chia sẻ ba lượt tải. Khi đổi trang, bỏ qua việc chưa bắt đầu.
export function createRowQueue(limit: number) {
  const waiting: Array<() => void> = [];
  let active = 0;
  return async function load<T>(signal: AbortSignal, read: () => Promise<T>) {
    if (active < limit) active++;
    else await new Promise<void>(resolve => waiting.push(resolve));
    try {
      signal.throwIfAborted();
      return await read();
    } finally {
      const next = waiting.shift();
      if (next) next();
      else active--;
    }
  };
}

const loadRow = createRowQueue(3);
const rowOptions = { staleTime: 30_000, retry: 1, refetchOnWindowFocus: false } as const;
const batch = { page: 1, pageSize: 100 };

export function useTablePayments(rows: Appointment[]) {
  return useQuery({
    queryKey: paymentKeys.list(batch),
    queryFn: ({ signal }) => listPayments(batch, signal),
    enabled: rows.some(mayHaveAppointmentPayments),
    ...rowOptions,
  });
}

export function useRowDetail(appointment: Appointment) {
  const { appointmentId, status } = appointment;
  return useQuery({
    queryKey: appointmentKeys.detail(appointmentId),
    queryFn: ({ signal }) => loadRow(signal, () => getAppointment(appointmentId, signal)),
    enabled: needsAppointmentDetail(appointment),
    refetchInterval: status === "Completed" ? false : 30_000,
    ...rowOptions,
  });
}

// Chỉ dùng danh sách chung khi đã có đủ trang để không bỏ sót phí trả muộn.
export function useRowPayments(appointment: Appointment, page: PaymentPage | undefined, loading: boolean) {
  const id = appointment.appointmentId;
  const complete = page && page.items.length === page.total;
  const single = useQuery({
    queryKey: paymentKeys.appointment(id),
    queryFn: ({ signal }) => loadRow(signal, () => listAppointmentPayments(id, signal)),
    enabled: mayHaveAppointmentPayments(appointment) && !loading && !complete,
    ...rowOptions,
  });
  return complete
    ? { data: page.items.filter(item => item.appointmentId === id), isPending: false, isError: false }
    : single;
}
