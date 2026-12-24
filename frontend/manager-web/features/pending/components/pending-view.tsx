"use client";

import { useState } from "react";
import { Alert } from "@/components/feedback/alert";
import { ErrorAlert } from "@/components/feedback/error-alert";
import { ForbiddenState } from "@/components/feedback/forbidden-state";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { isForbiddenError, PENDING_APPOINTMENT_CHANGED_MESSAGE, toApiError } from "@/lib/api/errors";
import { useAppointment, usePendingAppointments } from "@/lib/queries/appointments";
import {
  PENDING_TYPE_FILTERS,
  filterPendingAppointments,
  getPendingSubtitle,
  parsePendingTypeFilter,
  resolveSelectedAppointmentId,
  sortPendingAppointments,
  type PendingTypeFilter,
} from "../list";
import { PendingDetail } from "./pending-detail";
import { PendingEmptyState } from "./pending-empty-state";
import { PendingList } from "./pending-list";

type PendingViewProps = {
  type: PendingTypeFilter;
  // Lịch đang chọn hoặc lịch được mở từ danh sách MW-03.
  requestedId: string | null;
  onTypeChange: (type: PendingTypeFilter) => void;
  onSelect: (appointmentId: string) => void;
};

// MW-04 vùng 1, 2, 3 – Xử lý lịch hẹn chờ xác nhận (UI-Screens.md). Danh sách từ GET /appointments?status=Pending,
// hồ sơ thú cưng từ GET /pets/{petId}. Lọc theo loại làm ở web trên cùng một lần tải để có đủ số Spa, lưu trú ở tiêu đề.
export function PendingView({ type, requestedId, onTypeChange, onSelect }: PendingViewProps) {
  const { data, error, isPending, refetch } = usePendingAppointments();
  const items = data?.items ?? [];
  const requestedKey = requestedId?.toLowerCase() ?? "";
  const lookupRequested = data !== undefined
    && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(requestedKey)
    && !items.some((item) => item.appointmentId === requestedKey);
  const lookup = useAppointment(requestedKey, lookupRequested, true);
  const linked = lookupRequested && !lookup.isError && lookup.data?.status === "Pending"
    && (type === "all" || lookup.data.type === type) ? lookup.data : undefined;
  const all = sortPendingAppointments(linked ? [...items, linked] : items);
  const visible = filterPendingAppointments(all, type);
  const selectedId = lookupRequested && !linked ? null : resolveSelectedAppointmentId(visible, requestedKey);
  const selectedIndex = visible.findIndex((appointment) => appointment.appointmentId === selectedId);
  const selected = visible[selectedIndex];
  const [observed, setObserved] = useState<{ id: string; version: string; changed: boolean } | null>(null);
  if (selected && (selected.appointmentId !== observed?.id || selected.updatedAt !== observed.version)) {
    setObserved({ id: selected.appointmentId, version: selected.updatedAt, changed: selected.appointmentId === observed?.id });
  }
  // Lịch kế tiếp theo thứ tự đang hiển thị, lịch cuối thì lùi về lịch liền trước (UI-Screens MW-04, mục Hành vi).
  const nextId = (visible[selectedIndex + 1] ?? visible[selectedIndex - 1])?.appointmentId ?? null;

  function renderContent() {
    if (data === undefined) {
      if (isPending) {
        return (
          <p role="status" aria-busy="true" className="text-muted">
            Đang tải danh sách lịch chờ xác nhận…
          </p>
        );
      }
      if (isForbiddenError(error)) return <ForbiddenState />;
      return (
        <div className="flex flex-col items-start gap-3">
          <ErrorAlert error={error} className="w-full" />
          <Button variant="secondary" onClick={() => void refetch()}>
            Thử lại
          </Button>
        </div>
      );
    }

    if (all.length === 0 && !lookupRequested) {
      return (
        <div className="max-w-[720px] rounded-2xl border border-line bg-white">
          <PendingEmptyState />
        </div>
      );
    }

    return (
      <div className="flex flex-col gap-4">
        {data.total > data.items.length && (
          <Alert tone="warn">
            Có {data.total} lịch chờ xác nhận, đang hiển thị {data.items.length} lịch đầu tiên.
            {linked ? " Danh sách có thêm lịch vừa mở từ liên kết." : " Xử lý bớt rồi tải lại trang để xem tiếp."}
          </Alert>
        )}
        {lookupRequested && !linked && (
          lookup.isPending ? (
            <p role="status" className="text-muted">Đang tải lịch hẹn đã chọn…</p>
          ) : lookup.isError && toApiError(lookup.error).status !== 404 ? (
            <div className="flex flex-col items-start gap-3">
              <ErrorAlert error={lookup.error} className="w-full" />
              <Button variant="secondary" onClick={() => void lookup.refetch()}>Thử lại</Button>
            </div>
          ) : (
            <Alert tone="warn">Lịch hẹn đã chọn không còn trong danh sách chờ xác nhận.</Alert>
          )
        )}
        <div className="grid grid-cols-1 items-start gap-5 min-[1140px]:grid-cols-[minmax(280px,32%)_minmax(0,1fr)]">
          {visible.length === 0 ? (
            <Card>
              <p className="p-5 text-muted">Không có lịch nào thuộc loại này đang chờ xác nhận.</p>
            </Card>
          ) : (
            <PendingList appointments={visible} selectedId={selectedId} onSelect={onSelect} />
          )}
          {selected && (
            <div className="flex flex-col gap-3">
              {observed?.id === selected.appointmentId && observed.changed && (
                <Alert tone="warn">{PENDING_APPOINTMENT_CHANGED_MESSAGE}</Alert>
              )}
              <PendingDetail
                key={`${selected.appointmentId}:${selected.updatedAt}`}
                appointment={selected}
                onProcessed={() => {
                  if (nextId !== null) onSelect(nextId);
                }}
              />
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1>Lịch hẹn chờ xác nhận</h1>
          {data !== undefined && <p className="text-muted">{getPendingSubtitle(data.items)}</p>}
        </div>
        {data !== undefined && (
          <SegmentedControl
            label="Loại lịch hẹn"
            items={PENDING_TYPE_FILTERS}
            value={type}
            onChange={(value) => onTypeChange(parsePendingTypeFilter(value))}
          />
        )}
      </div>
      {renderContent()}
    </div>
  );
}
