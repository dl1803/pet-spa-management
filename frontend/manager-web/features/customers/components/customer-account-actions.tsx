import { Alert } from "@/components/feedback/alert";
import { Icon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import type { CustomerDetail } from "@/lib/api/types";
import { getCustomerAvailableActions } from "../account-matrix";

type CustomerAccountActionsProps = {
  customer: CustomerDetail;
  activationCodeIssued: boolean;
  isBusy: boolean;
  onIssueActivation: () => void;
  onIssueResetPassword: () => void;
  onDeactivateLogin: () => void;
  onActivateLogin: () => void;
  onUnlockBooking: () => void;
  onRefresh: () => void;
};

export function CustomerAccountActions({
  customer,
  activationCodeIssued,
  isBusy,
  onIssueActivation,
  onIssueResetPassword,
  onDeactivateLogin,
  onActivateLogin,
  onUnlockBooking,
  onRefresh,
}: CustomerAccountActionsProps) {
  const actions = getCustomerAvailableActions(customer);

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader title="Tài khoản đăng nhập" />
        <CardBody>
          <div className="flex flex-col gap-3">
            <p className="text-sm text-muted">Quản lý kích hoạt, cấp mã đặt lại mật khẩu và quyền đăng nhập.</p>
            {customer.accountStatus === "WalkIn" && activationCodeIssued && (
              <Alert tone="info" icon="info">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span>Đã cấp mã, chờ khách hoàn tất. Hồ sơ vẫn ở trạng thái Vãng lai.</span>
                  <Button variant="secondary" size="sm" onClick={onRefresh} disabled={isBusy}>
                    Tải lại chi tiết
                  </Button>
                </div>
              </Alert>
            )}

            {actions.resetUnavailableReason && (
              <p className="text-sm text-muted">{actions.resetUnavailableReason}</p>
            )}

            <div className="flex flex-wrap gap-2.5">
              {actions.canIssueActivation && (
                <Button disabled={isBusy} onClick={onIssueActivation}>
                  <Icon name="key" className="size-4" />
                  {activationCodeIssued ? "Cấp lại mã kích hoạt" : "Kích hoạt tài khoản"}
                </Button>
              )}

              {actions.canIssueResetPassword && (
                <Button variant="secondary" disabled={isBusy} onClick={onIssueResetPassword}>
                  <Icon name="key" className="size-4" />
                  Đặt lại mật khẩu
                </Button>
              )}

              {actions.canDeactivateLogin && (
                <Button variant="danger" disabled={isBusy} onClick={onDeactivateLogin}>
                  <Icon name="lock" className="size-4" />
                  Khóa đăng nhập
                </Button>
              )}

              {actions.canActivateLogin && (
                <Button variant="secondary" disabled={isBusy} onClick={onActivateLogin}>
                  <Icon name="unlock" className="size-4" />
                  Mở khóa đăng nhập
                </Button>
              )}
            </div>
          </div>
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Quyền tự đặt lịch" />
        <CardBody>
          <div className="flex flex-col gap-3">
            <p className="text-sm text-muted">Được quản lý độc lập với trạng thái đăng nhập tài khoản.</p>
            {customer.isBookingLocked ? (
              <>
                <p className="text-sm">
                  Khách hiện đang bị <strong>khóa tự đặt lịch</strong> trực tuyến do vượt ngưỡng vắng mặt. Thao tác này chỉ
                  gỡ khóa tự đặt lịch, không thay đổi quyền đăng nhập.
                </p>
                <div>
                  <Button variant="secondary" disabled={isBusy} onClick={onUnlockBooking}>
                    <Icon name="unlock" className="size-4" />
                    Gỡ khóa tự đặt lịch
                  </Button>
                </div>
              </>
            ) : customer.accountStatus === "WalkIn" ? (
              <p className="text-sm text-muted">
                Hồ sơ chưa bị khóa đặt lịch, nhưng khách vãng lai chưa có tài khoản nên chưa thể tự đặt lịch trực tuyến.
              </p>
            ) : (
              <p className="text-sm text-muted">Khách hiện không bị khóa quyền tự đặt lịch trực tuyến.</p>
            )}
          </div>
        </CardBody>
      </Card>
    </div>
  );
}
