"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useToast } from "@/components/feedback/toast";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { CounterPaymentForm } from "@/features/reception-payments/components/counter-payment-form";
import { PaymentTicket } from "@/features/reception-payments/components/payment-ticket";
import {
  COUNTER_PAYMENTS_QUERY_KEY,
  counterPaymentsKey,
  describePaymentRow,
  NO_PAYMENTS_MESSAGE,
  resolveSelectedRow,
  type CounterPaymentsData,
} from "@/features/reception-payments/payment";
import { toApiError } from "@/lib/api/errors";
import { payAtCounter } from "@/lib/api/endpoints/payments";
import type { CounterPaymentRequest, Payment, PaymentKind } from "@/lib/api/types";
import { formatMoney } from "@/lib/format";
import { appointmentKeys } from "@/lib/queries/appointments";

type PaymentsWorkspaceProps = {
  data: CounterPaymentsData;
  // ?appointmentId=: chọn sẵn khoản của lịch hẹn đó nếu có.
  appointmentId: string | null;
  todayKey: string;
  onPaymentRecorded: (kind: PaymentKind, appointmentId: string) => void;
};

type PayVariables = {
  paymentId: string;
  appointmentId: string;
  amount: number;
  request: CounterPaymentRequest;
};

export function PaymentsWorkspace({ data, appointmentId, todayKey, onPaymentRecorded }: PaymentsWorkspaceProps) {
  const { rows, confirmerName } = data;
  const [selectedPaymentId, setSelectedPaymentId] = useState<string | null>(null);
  const queryClient = useQueryClient();
  const { showSuccess, showError } = useToast();
  const selected = resolveSelectedRow(rows, selectedPaymentId, appointmentId);

  const payMutation = useMutation({
    mutationFn: ({ paymentId, request }: PayVariables) => payAtCounter(paymentId, request),
    onSuccess: async ({ status }, variables) => {
      const paymentKey = appointmentKeys.payments(variables.appointmentId);
      // Bước tiếp nhận/trả dùng lại cache của khoản thanh toán đã mở trước khi thu.
      await queryClient.cancelQueries({ queryKey: paymentKey });
      queryClient.setQueryData<Payment[]>(paymentKey, (payments) => payments?.map((payment) => (
        payment.paymentId === variables.paymentId
          ? { ...payment, status, method: variables.request.method, receivedAmount: variables.request.receivedAmount }
          : payment
      )));
      showSuccess(`Đã ghi nhận thanh toán ${formatMoney(variables.amount)}`);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: COUNTER_PAYMENTS_QUERY_KEY }),
        queryClient.invalidateQueries({ queryKey: paymentKey }),
      ]);
    },
    onError: async (error, { paymentId }) => {
      const failure = toApiError(error);
      const isNotFound = failure.status === 404;
      if (isNotFound || (failure.status === 409 && failure.code !== "AMOUNT_MISMATCH")) {
        await queryClient.invalidateQueries({ queryKey: COUNTER_PAYMENTS_QUERY_KEY });
      }
      const latest = queryClient.getQueryData<CounterPaymentsData>(counterPaymentsKey(appointmentId, todayKey));
      if (isNotFound || selected?.payment.paymentId !== paymentId || latest?.rows.every((row) => row.payment.paymentId !== paymentId)) {
        showError(failure);
      }
    },
  });

  if (selected === null) {
    return (
      <Card>
        <EmptyState
          icon="wallet"
          title={NO_PAYMENTS_MESSAGE}
          description="Khoản đã thu xong hoặc chưa đến thời điểm thu sẽ không hiện ở đây."
        />
      </Card>
    );
  }

  const selectedPayment = selected.payment;
  const failedVariables = payMutation.variables;
  const failure = payMutation.isError && failedVariables?.paymentId === selectedPayment.paymentId
    ? toApiError(payMutation.error)
    : null;
  const submissionFailure = failure && failure.status !== 404 && failedVariables
    ? { error: failure, receivedAmount: failedVariables.request.receivedAmount }
    : undefined;

  return (
    <div className="grid grid-cols-[minmax(300px,400px)_minmax(0,1fr)] items-start gap-6 max-[900px]:grid-cols-1">
      <Card>
        <CardHeader title="Khoản cần thu">
          <span className="text-xs text-muted">{rows.length} khoản</span>
        </CardHeader>
        <ul className="flex flex-col gap-3 p-4">
          {rows.map((row) => (
            <li key={row.payment.paymentId}>
              <PaymentTicket
                row={row}
                description={describePaymentRow(row, todayKey)}
                selected={row.payment.paymentId === selectedPayment.paymentId}
                onSelect={() => setSelectedPaymentId(row.payment.paymentId)}
              />
            </li>
          ))}
        </ul>
      </Card>
      <Card>
        <CounterPaymentForm
          key={selectedPayment.paymentId}
          row={selected}
          confirmerName={confirmerName}
          isSubmitting={payMutation.isPending}
          submissionFailure={submissionFailure}
          onClearAmountError={payMutation.reset}
          onSubmit={(request) => {
            if (payMutation.isPending) return;
            payMutation.mutate(
              {
                paymentId: selectedPayment.paymentId,
                appointmentId: selected.appointment.appointmentId,
                amount: selectedPayment.amount,
                request,
              },
              { onSuccess: () => onPaymentRecorded(selectedPayment.kind, selectedPayment.appointmentId) },
            );
          }}
        />
      </Card>
    </div>
  );
}
