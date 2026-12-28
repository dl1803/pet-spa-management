"use client";

import { useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { ErrorAlert } from "@/components/feedback/error-alert";
import { ForbiddenState } from "@/components/feedback/forbidden-state";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/ui/field";
import { Input, Select } from "@/components/ui/input";
import { Pager } from "@/components/ui/pager";
import { isForbiddenError } from "@/lib/api/errors";
import { formatDate } from "@/lib/format";
import { APPOINTMENT_STATUS_LABELS, APPOINTMENT_TYPE_LABELS } from "@/lib/labels";
import { getPageRange, resolvePage } from "@/lib/pagination";
import { useAppointments } from "@/lib/queries/appointments";
import { ROUTES } from "@/lib/routes";
import { AppointmentsTable } from "../components/appointments-table";
import {
  APPOINTMENT_PAGE_SIZE,
  APPOINTMENT_STATUSES,
  APPOINTMENT_TYPES,
  MAX_APPOINTMENT_DATE,
  MIN_APPOINTMENT_DATE,
  appointmentsHref,
  parseAppointmentDate,
  readAppointmentFilters,
  type AppointmentFilters,
} from "../list";

export function AppointmentsLoading() {
  return <p role="status" aria-busy="true" className="px-4 py-6 text-muted">Đang tải danh sách lịch hẹn…</p>;
}

export function AppointmentsScreen() {
  const searchParams = useSearchParams();
  const observedSearch = searchParams.toString();
  const filters = readAppointmentFilters(searchParams);
  const list = useAppointments({ ...filters, pageSize: APPOINTMENT_PAGE_SIZE });
  const { data } = list;
  const page = data ? resolvePage(filters.page, data.total, data.pageSize) : filters.page;
  const correctedHref = page !== filters.page ? appointmentsHref({ ...filters, page }) : null;

  useEffect(() => {
    if (correctedHref && window.location.pathname === ROUTES.appointments
      && new URLSearchParams(window.location.search).toString() === observedSearch) {
      window.history.replaceState(null, "", correctedHref);
    }
  }, [correctedHref, observedSearch]);

  function navigate(next: Partial<AppointmentFilters>) {
    const current = readAppointmentFilters(new URLSearchParams(window.location.search));
    window.history.replaceState(null, "", appointmentsHref({ ...current, page: 1, ...next }));
  }

  if (isForbiddenError(list.error)) return <ForbiddenState />;

  const isFiltered = Boolean(filters.type || filters.status || filters.date);
  const range = data && getPageRange(data.page, data.pageSize, data.total);
  const listSearch = appointmentsHref(filters).split("?")[1];
  const dateLabel = filters.date ? `Ngày · ${formatDate(filters.date)}` : "Ngày (định dạng trình duyệt)";

  return (
    <Card>
      <div className="flex flex-wrap items-end gap-3 border-b border-line-soft p-4">
        <Field id="appointment-type" label="Loại lịch" className="min-w-32 flex-1 sm:flex-none">
          <Select
            id="appointment-type"
            value={filters.type ?? ""}
            onChange={(event) => navigate({ type: APPOINTMENT_TYPES.find((type) => type === event.target.value) })}
          >
            <option value="">Mọi loại</option>
            {APPOINTMENT_TYPES.map((type) => <option key={type} value={type}>{APPOINTMENT_TYPE_LABELS[type]}</option>)}
          </Select>
        </Field>
        <Field id="appointment-status" label="Trạng thái" className="min-w-40 flex-1 sm:flex-none">
          <Select
            id="appointment-status"
            value={filters.status ?? ""}
            onChange={(event) => navigate({ status: APPOINTMENT_STATUSES.find((status) => status === event.target.value) })}
          >
            <option value="">Mọi trạng thái</option>
            {APPOINTMENT_STATUSES.map((status) => <option key={status} value={status}>{APPOINTMENT_STATUS_LABELS[status]}</option>)}
          </Select>
        </Field>
        <Field id="appointment-date" label={dateLabel} className="min-w-36 flex-1 sm:flex-none">
          <Input
            id="appointment-date"
            type="date"
            min={MIN_APPOINTMENT_DATE}
            max={MAX_APPOINTMENT_DATE}
            value={filters.date ?? ""}
            onChange={(event) => navigate({ date: parseAppointmentDate(event.target.value) })}
          />
        </Field>
        {isFiltered && <Button variant="ghost" onClick={() => window.history.replaceState(null, "", ROUTES.appointments)}>Bỏ bộ lọc</Button>}
        {data && !correctedHref && (
          <p role="status" className="pb-2 text-sm text-muted tabular-nums sm:ml-auto">{data.total} lịch hẹn</p>
        )}
      </div>

      {list.isError && (
        <div className="flex flex-col items-start gap-3 p-4">
          <ErrorAlert error={list.error} className="w-full" />
          <Button variant="secondary" onClick={() => void list.refetch()}>Thử lại</Button>
        </div>
      )}
      {(list.isPending || correctedHref) && <AppointmentsLoading />}
      {data && range && !correctedHref && (
        <>
          {data.items.length === 0 ? (
            <EmptyState
              icon="calendar"
              title={isFiltered ? "Không có lịch hẹn khớp bộ lọc" : "Chưa có lịch hẹn"}
              description={isFiltered ? "Đổi hoặc bỏ bộ lọc để xem các lịch hẹn khác." : "Lịch spa và lưu trú sẽ xuất hiện sau khi được đặt."}
            />
          ) : <AppointmentsTable rows={data.items} listSearch={listSearch} />}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line-soft px-4 py-3">
            <p className="text-xs text-muted tabular-nums">
              Hiển thị {range.from} – {range.to} trong {data.total} lịch hẹn
            </p>
            <Pager
              className=""
              page={data.page}
              pageSize={data.pageSize}
              total={data.total}
              onPageChange={(next) => navigate({ page: next })}
            />
          </div>
        </>
      )}
    </Card>
  );
}
