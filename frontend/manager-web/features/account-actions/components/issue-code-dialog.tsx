"use client";

import { useEffect, useId, useState } from "react";
import { Alert } from "@/components/feedback/alert";
import { Icon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import type { IssueCodeResponse } from "@/lib/api/types";
import { formatPhone } from "@/lib/format";
import {
  formatCodeExpiryVietnam,
  getIssueCodeErrorState,
  isCodeExpired,
  maskVerificationCode,
  type IssueCodeKind,
} from "../code-utils";

type IssueCodeDialogProps = {
  kind: IssueCodeKind;
  fullName: string;
  phone: string;
  accountTypeLabel: string;
  roleLabel?: string;
  isReissue?: boolean;
  onIssue: () => Promise<IssueCodeResponse>;
  onIssued?: () => void;
  onRefreshTarget?: () => void;
  onClose: () => void;
};

const COPY_BY_KIND: Record<
  IssueCodeKind,
  { title: string; description: string; issueLabel: string; reissueNote: string }
> = {
  "customer-reset": {
    title: "Cấp mã đặt lại mật khẩu",
    description: "Xác minh đúng chủ tài khoản tại quầy trước khi cấp mã một lần.",
    issueLabel: "Cấp mã đặt lại",
    reissueNote: "Mã mới sẽ thay thế mã cũ chưa sử dụng. Mật khẩu hiện tại vẫn có hiệu lực cho tới khi khách hoàn tất.",
  },
  "staff-reset": {
    title: "Cấp mã đặt lại mật khẩu nhân viên",
    description: "Xác minh đúng nhân viên tại quầy trước khi cấp mã một lần.",
    issueLabel: "Cấp mã đặt lại",
    reissueNote: "Mã mới sẽ thay thế mã cũ chưa sử dụng. Mật khẩu hiện tại vẫn có hiệu lực cho tới khi nhân viên hoàn tất.",
  },
  "customer-activation": {
    title: "Kích hoạt tài khoản khách vãng lai",
    description: "Đối chiếu hồ sơ trực tiếp để cấp mã một lần cho khách tự đặt mật khẩu.",
    issueLabel: "Cấp mã kích hoạt",
    reissueNote: "Nếu bạn cấp lại, mã kích hoạt trước đó sẽ lập tức mất hiệu lực.",
  },
};

export function IssueCodeDialog({
  kind,
  fullName,
  phone,
  accountTypeLabel,
  roleLabel,
  isReissue = false,
  onIssue,
  onIssued,
  onRefreshTarget,
  onClose,
}: IssueCodeDialogProps) {
  const copy = COPY_BY_KIND[kind];
  const verifyCheckboxId = useId();
  const [verified, setVerified] = useState(false);
  const [isIssuing, setIsIssuing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [issued, setIssued] = useState<IssueCodeResponse | null>(null);
  const [showCode, setShowCode] = useState(false);
  const [expired, setExpired] = useState(false);

  // Tự kiểm tra hết hạn để ẩn mã khỏi màn hình khi quá expiresAt.
  useEffect(() => {
    if (!issued) return;
    if (isCodeExpired(issued.expiresAt)) {
      setExpired(true);
      setShowCode(false);
      return;
    }
    const timer = window.setInterval(() => {
      if (isCodeExpired(issued.expiresAt)) {
        setExpired(true);
        setShowCode(false);
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [issued]);

  // Xóa mã khỏi bộ nhớ component khi đóng hoặc unmount.
  useEffect(() => {
    return () => {
      setIssued(null);
      setShowCode(false);
    };
  }, []);

  function handleSafeClose() {
    if (isIssuing) return;
    setIssued(null);
    setShowCode(false);
    setVerified(false);
    onClose();
  }

  function handleReissueStep() {
    setIssued(null);
    setShowCode(false);
    setExpired(false);
    setVerified(false);
    setErrorMessage(null);
  }

  async function handleSubmit() {
    if (!verified || isIssuing) return;
    setIsIssuing(true);
    setErrorMessage(null);
    try {
      const result = await onIssue();
      setIssued(result);
      setShowCode(false);
      setExpired(isCodeExpired(result.expiresAt));
      onIssued?.();
    } catch (error) {
      const state = getIssueCodeErrorState(error);
      setErrorMessage(state.message);
      if (state.shouldRefreshTarget) onRefreshTarget?.();
    } finally {
      setIsIssuing(false);
    }
  }

  return (
    <Modal
      icon="key"
      tone={kind === "customer-activation" ? "teal" : "warn"}
      title={copy.title}
      description={copy.description}
      onClose={handleSafeClose}
    >
      <div className="space-y-4 px-6 pb-6 pt-4">
        <div className="rounded-surface border border-line-soft bg-oat/70 p-3.5 text-sm">
          <dl className="grid grid-cols-[120px_minmax(0,1fr)] gap-y-1.5">
            <dt className="text-muted">Họ tên</dt>
            <dd className="font-semibold break-words">{fullName}</dd>
            <dt className="text-muted">Số đăng nhập</dt>
            <dd className="font-semibold tabular-nums">{formatPhone(phone)}</dd>
            <dt className="text-muted">Loại tài khoản</dt>
            <dd>{accountTypeLabel}</dd>
            {roleLabel && (
              <>
                <dt className="text-muted">Vai trò</dt>
                <dd>{roleLabel}</dd>
              </>
            )}
          </dl>
        </div>

        <div role="status" aria-live="polite">
          {errorMessage && <Alert tone="danger">{errorMessage}</Alert>}
        </div>

        {issued === null ? (
          <>
            <Alert tone={isReissue ? "warn" : "info"} icon="info">
              {copy.reissueNote} Không yêu cầu quản lý đặt hoặc đọc mật khẩu thay chủ tài khoản.
            </Alert>

            <label
              htmlFor={verifyCheckboxId}
              className="flex cursor-pointer items-start gap-2.5 rounded-control border border-line bg-white p-3 text-sm"
            >
              <input
                id={verifyCheckboxId}
                type="checkbox"
                checked={verified}
                disabled={isIssuing}
                onChange={(event) => setVerified(event.target.checked)}
                className="mt-0.5 size-4 shrink-0 accent-lagoon"
              />
              <span>
                Tôi xác nhận đã đối chiếu trực tiếp chủ tài khoản tại quầy theo đúng tên hồ sơ và số điện thoại trên.
              </span>
            </label>

            <div className="flex justify-end gap-2.5 pt-2">
              <Button variant="secondary" data-initial-focus="" disabled={isIssuing} onClick={handleSafeClose}>
                Hủy
              </Button>
              <Button loading={isIssuing} disabled={!verified} onClick={() => void handleSubmit()}>
                {copy.issueLabel}
              </Button>
            </div>
          </>
        ) : expired ? (
          <>
            <Alert tone="warn">
              Mã xác minh đã hết hạn lúc {formatCodeExpiryVietnam(issued.expiresAt)} (giờ Việt Nam) và đã được ẩn. Bạn có
              thể xác minh lại để cấp mã mới.
            </Alert>
            <div className="flex justify-end gap-2.5 pt-2">
              <Button variant="secondary" onClick={handleSafeClose}>
                Đóng
              </Button>
              <Button onClick={handleReissueStep}>Cấp lại mã</Button>
            </div>
          </>
        ) : (
          <>
            <Alert tone="info" icon="info">
              Mã chỉ hiển thị một lần tại hộp thoại này. Hãy bàn giao riêng cho đúng người; đóng hộp thoại sẽ xóa mã khỏi
              màn hình.
            </Alert>

            <div className="rounded-surface border border-line bg-mist/60 p-4 text-center">
              <p className="text-xs font-medium text-muted">Mã xác minh một lần (giữ số 0 ở đầu)</p>
              <div className="mt-2 flex items-center justify-center gap-2">
                <span className="font-mono text-2xl font-bold tracking-[0.2em] tabular-nums">
                  {showCode ? issued.code : maskVerificationCode(issued.code)}
                </span>
                <button
                  type="button"
                  aria-label={showCode ? "Ẩn mã xác minh" : "Hiện mã xác minh"}
                  aria-pressed={showCode}
                  onClick={() => setShowCode((current) => !current)}
                  className="grid size-10 cursor-pointer place-items-center rounded-control border border-line bg-white text-ink hover:bg-mist focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-lagoon"
                >
                  <Icon name={showCode ? "eye-off" : "eye"} className="size-4" />
                </button>
              </div>
              <p className="mt-2 text-xs text-muted">
                Hết hạn lúc <strong>{formatCodeExpiryVietnam(issued.expiresAt)}</strong> (giờ Việt Nam)
              </p>
            </div>

            <div className="flex justify-end gap-2.5 pt-2">
              <Button variant="secondary" onClick={handleReissueStep}>
                Cấp lại
              </Button>
              <Button data-initial-focus="" onClick={handleSafeClose}>
                Đã bàn giao
              </Button>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}
