"use client";

import { useQuery } from "@tanstack/react-query";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { ErrorAlert } from "@/components/feedback/error-alert";
import { ForbiddenState } from "@/components/feedback/forbidden-state";
import { PageHeader } from "@/components/layout/page-header";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { PaymentsWorkspace } from "@/features/reception-payments/components/payments-workspace";
import { loadCounterPayments } from "@/features/reception-payments/load-payments";
import { counterPaymentsKey, getPaymentReturn } from "@/features/reception-payments/payment";
import { isForbiddenError } from "@/lib/api/errors";
import { useSession } from "@/lib/auth/session-context";
import { ROUTES } from "@/lib/routes";
import { getStoreDateKey } from "@/lib/time";

function PaymentsSkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      className="grid grid-cols-[minmax(300px,400px)_minmax(0,1fr)] items-start gap-6 max-[900px]:grid-cols-1"
    >
      <span className="sr-only">Đang tải khoản cần thu…</span>
      <Card>
        <div className="flex flex-col gap-3 p-4">
          <Skeleton className="h-5 w-32 rounded-md" />
          <Skeleton className="h-[84px] rounded-2xl" />
          <Skeleton className="h-[84px] rounded-2xl" />
        </div>
      </Card>
      <Card>
        <div className="flex flex-col gap-4 p-5">
          <Skeleton className="h-6 w-56 rounded-md" />
          <Skeleton className="h-24 rounded-xl" />
          <Skeleton className="h-9 w-48 rounded-md" />
          <Skeleton className="h-11 rounded-[10px]" />
        </div>
      </Card>
    </div>
  );
}

export function CounterPaymentScreen() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const appointmentId = searchParams.get("appointmentId")?.trim() || null;
  const from = searchParams.get("from");
  const returnKind = from === "check-in" ? "Stay" : from === "check-out" ? "LateFee" : null;
  const returnTo = appointmentId && returnKind ? getPaymentReturn(returnKind, appointmentId) : null;
  const [todayKey] = useState(() => getStoreDateKey(new Date()));
  const { me } = useSession();
  // Người xác nhận ở chân thẻ là Lễ tân đang đăng nhập (GET /me đã tải khi khôi phục phiên).
  const confirmerName = me?.fullName?.trim() || me?.userName || "";
  const query = useQuery({
    queryKey: counterPaymentsKey(appointmentId),
    queryFn: () => loadCounterPayments(confirmerName, appointmentId),
  });

  return (
    <>
      <PageHeader
        title="Thanh toán tại quầy"
        description="Số tiền do hệ thống tính. Chỉ ghi nhận Đã thanh toán khi nhận đủ tiền."
      >
        {returnTo && <ButtonLink href={returnTo.href} variant="secondary">{returnTo.label}</ButtonLink>}
        {appointmentId && (
          <ButtonLink href={ROUTES.payments} variant="secondary">Tất cả khoản cần thu</ButtonLink>
        )}
      </PageHeader>
      {query.data !== undefined ? (
        <PaymentsWorkspace
          key={appointmentId}
          data={{ ...query.data, confirmerName }}
          appointmentId={appointmentId}
          todayKey={todayKey}
          onPaymentRecorded={(kind, id) => router.replace(getPaymentReturn(kind, id).href)}
        />
      ) : query.isError ? (
        isForbiddenError(query.error) ? (
          <ForbiddenState />
        ) : (
          <div className="flex flex-col items-start gap-3">
            <ErrorAlert error={query.error} className="w-full" />
            <Button variant="secondary" onClick={() => void query.refetch()}>
              Thử lại
            </Button>
          </div>
        )
      ) : (
        <PaymentsSkeleton />
      )}
    </>
  );
}
