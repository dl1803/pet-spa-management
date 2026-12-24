"use client";

import Link from "next/link";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ErrorAlert } from "@/components/feedback/error-alert";
import { ForbiddenState } from "@/components/feedback/forbidden-state";
import { useToast } from "@/components/feedback/toast";
import { Icon } from "@/components/icons";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { IssueCodeDialog } from "@/features/account-actions/components/issue-code-dialog";
import { isForbiddenError, toApiError } from "@/lib/api/errors";
import { formatDate, formatPhone, formatTime } from "@/lib/format";
import {
  customerKeys,
  useActivateCustomer,
  useCustomerDetail,
  useDeactivateCustomer,
  useIssueCustomerActivationCode,
  useIssueCustomerResetCode,
  useUnlockBooking,
} from "@/lib/queries/customers";
import { ROUTES } from "@/lib/routes";
import { describeActivateCustomerSuccess, describeUnlockBookingSuccess } from "../account-matrix";
import { CustomerAccountActions } from "../components/customer-account-actions";
import { CustomerAccountStatusTag, CustomerBookingLockTag } from "../components/customer-status-tags";
import { ActivateCustomerDialog, DeactivateCustomerDialog } from "../components/login-lock-dialogs";
import { UnlockBookingDialog } from "../components/unlock-booking-dialog";

type DialogState = "activation" | "reset-password" | "deactivate" | "activate" | "unlock-booking" | null;

export function CustomerDetailScreen({ customerId }: { customerId: string }) {
  const queryClient = useQueryClient();
  const { showError, showSuccess } = useToast();
  const detailQuery = useCustomerDetail(customerId);
  const refreshCustomerData = () => {
    void queryClient.invalidateQueries({ queryKey: customerKeys.all, refetchType: "all" });
  };
  const deactivateCustomer = useDeactivateCustomer();
  const activateCustomer = useActivateCustomer();
  const unlockBooking = useUnlockBooking();
  const issueResetCode = useIssueCustomerResetCode();
  const issueActivationCode = useIssueCustomerActivationCode();

  const [dialog, setDialog] = useState<DialogState>(null);
  const [activationIssuedForId, setActivationIssuedForId] = useState<string | null>(null);

  // Chỉ hiển thị dữ liệu khi khớp đúng customerId hiện tại (không hiển thị stale data khi đổi ID).
  const customer = detailQuery.data?.customerId === customerId ? detailQuery.data : undefined;
  const isBusy = deactivateCustomer.isPending || activateCustomer.isPending || unlockBooking.isPending;

  function handleConfirmDeactivate() {
    if (!customer || deactivateCustomer.isPending) return;
    deactivateCustomer.mutate(customer.customerId, {
      onSuccess: () => {
        setDialog(null);
        showSuccess("Đã khóa đăng nhập tài khoản khách hàng.");
      },
      onError: (failure) => {
        setDialog(null);
        showError(failure);
      },
    });
  }

  function handleConfirmActivate() {
    if (!customer || activateCustomer.isPending) return;
    const isBookingLocked = customer.isBookingLocked;
    activateCustomer.mutate(customer.customerId, {
      onSuccess: () => {
        setDialog(null);
        showSuccess(describeActivateCustomerSuccess(isBookingLocked));
      },
      onError: (failure) => {
        setDialog(null);
        showError(failure);
      },
    });
  }

  function handleConfirmUnlockBooking() {
    if (!customer || unlockBooking.isPending) return;
    const accountStatus = customer.accountStatus;
    unlockBooking.mutate(customer.customerId, {
      onSuccess: () => {
        setDialog(null);
        showSuccess(describeUnlockBookingSuccess(accountStatus));
      },
      onError: (failure) => {
        setDialog(null);
        showError(failure);
      },
    });
  }

  const backLink = (
    <Link
      href={ROUTES.customers}
      className="inline-flex w-fit items-center gap-1.5 text-sm font-semibold text-lagoon-700 hover:underline"
    >
      <Icon name="chev-l" className="size-4" />
      Quay lại danh bạ khách hàng
    </Link>
  );

  if (detailQuery.isPending) {
    return (
      <div className="flex flex-col gap-5">
        {backLink}
        <Card>
          <CardBody>
            <p role="status" aria-busy="true" className="text-muted">
              Đang tải chi tiết khách hàng…
            </p>
          </CardBody>
        </Card>
      </div>
    );
  }

  if (detailQuery.isError) {
    const apiError = toApiError(detailQuery.error);
    if (isForbiddenError(apiError)) {
      return (
        <div className="flex flex-col gap-5">
          {backLink}
          <ForbiddenState />
        </div>
      );
    }
    if (apiError.status === 404) {
      return (
        <div className="flex flex-col gap-5">
          {backLink}
          <Card>
            <EmptyState
              icon="users"
              title="Không tìm thấy hồ sơ khách hàng"
              description="Hồ sơ có thể không tồn tại hoặc đường dẫn không đúng."
              action={
                <Link
                  href={ROUTES.customers}
                  className="inline-flex min-h-11 items-center justify-center rounded-full border border-control bg-white px-4 text-sm font-medium text-ink transition-colors hover:bg-mist"
                >
                  Về danh sách khách hàng
                </Link>
              }
            />
          </Card>
        </div>
      );
    }
    return (
      <div className="flex flex-col items-start gap-4">
        {backLink}
        <ErrorAlert error={detailQuery.error} className="w-full" />
        <Button variant="secondary" onClick={() => void detailQuery.refetch()}>
          Thử lại
        </Button>
      </div>
    );
  }

  if (!customer) {
    return (
      <div className="flex flex-col gap-5">
        {backLink}
        <Card>
          <CardBody>
            <p role="status" aria-busy="true" className="text-muted">
              Đang tải chi tiết khách hàng…
            </p>
          </CardBody>
        </Card>
      </div>
    );
  }

  const activationCodeIssued = customer.accountStatus === "WalkIn" && activationIssuedForId === customer.customerId;

  return (
    <div className="flex flex-col gap-5">
      {backLink}

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <Avatar name={customer.fullName} tone={customer.accountStatus === "WalkIn" ? "apricot" : "teal"} />
          <div className="min-w-0">
            <h1 className="break-words">{customer.fullName}</h1>
            <p className="mt-0.5 text-muted tabular-nums">{formatPhone(customer.phone)}</p>
          </div>
        </div>
        <Button variant="secondary" onClick={() => void detailQuery.refetch()} disabled={detailQuery.isFetching}>
          Tải lại
        </Button>
      </div>

      <Card>
        <CardHeader title="Thông tin hồ sơ" />
        <CardBody>
          <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <dt className="text-xs font-semibold text-muted">Số điện thoại</dt>
              <dd className="mt-1 font-medium tabular-nums">{formatPhone(customer.phone)}</dd>
            </div>
            <div>
              <dt className="text-xs font-semibold text-muted">Email</dt>
              <dd className="mt-1 break-all">
                {customer.email ? customer.email : <span className="text-muted">Chưa cung cấp</span>}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-semibold text-muted">Ngày tạo hồ sơ</dt>
              <dd className="mt-1 tabular-nums">
                {formatDate(customer.createdAt)} · {formatTime(customer.createdAt)}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-semibold text-muted">Trạng thái hai quyền</dt>
              <dd className="mt-1.5 flex flex-wrap gap-2">
                <CustomerAccountStatusTag status={customer.accountStatus} />
                <CustomerBookingLockTag
                  accountStatus={customer.accountStatus}
                  isBookingLocked={customer.isBookingLocked}
                />
              </dd>
            </div>
          </dl>
        </CardBody>
      </Card>

      <CustomerAccountActions
        customer={customer}
        activationCodeIssued={activationCodeIssued}
        isBusy={isBusy}
        onIssueActivation={() => setDialog("activation")}
        onIssueResetPassword={() => setDialog("reset-password")}
        onDeactivateLogin={() => setDialog("deactivate")}
        onActivateLogin={() => setDialog("activate")}
        onUnlockBooking={() => setDialog("unlock-booking")}
        onRefresh={() => void detailQuery.refetch()}
      />

      {dialog === "activation" && (
        <IssueCodeDialog
          kind="customer-activation"
          fullName={customer.fullName}
          phone={customer.phone}
          accountTypeLabel="Khách hàng vãng lai"
          isReissue={activationCodeIssued}
          onIssue={() => issueActivationCode.mutateAsync(customer.customerId)}
          onIssued={() => setActivationIssuedForId(customer.customerId)}
          onRefreshTarget={refreshCustomerData}
          onClose={() => setDialog(null)}
        />
      )}

      {dialog === "reset-password" && (
        <IssueCodeDialog
          kind="customer-reset"
          fullName={customer.fullName}
          phone={customer.phone}
          accountTypeLabel="Khách hàng"
          onIssue={() => issueResetCode.mutateAsync(customer.customerId)}
          onRefreshTarget={refreshCustomerData}
          onClose={() => setDialog(null)}
        />
      )}

      {dialog === "deactivate" && (
        <DeactivateCustomerDialog
          customer={customer}
          isSubmitting={deactivateCustomer.isPending}
          onConfirm={handleConfirmDeactivate}
          onCancel={() => setDialog(null)}
        />
      )}

      {dialog === "activate" && (
        <ActivateCustomerDialog
          customer={customer}
          isSubmitting={activateCustomer.isPending}
          onConfirm={handleConfirmActivate}
          onCancel={() => setDialog(null)}
        />
      )}

      {dialog === "unlock-booking" && (
        <UnlockBookingDialog
          customer={customer}
          onConfirm={handleConfirmUnlockBooking}
          onCancel={() => setDialog(null)}
        />
      )}
    </div>
  );
}
