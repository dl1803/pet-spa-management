"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { ErrorAlert } from "@/components/feedback/error-alert";
import { ForbiddenState } from "@/components/feedback/forbidden-state";
import { Icon } from "@/components/icons";
import { PageHeader } from "@/components/layout/page-header";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { FilterChip } from "@/components/ui/filter-chip";
import { Skeleton } from "@/components/ui/skeleton";
import { ReceptionAppointmentsTable } from "@/features/reception-appointments/components/reception-appointments-table";
import {
  APPOINTMENT_FILTERS,
  countByFilter,
  matchesFilter,
  RECEPTION_MAX_DATE,
  RECEPTION_MIN_DATE,
  resolveAppointmentFilter,
  resolveDateKey,
  sortByTime,
} from "@/features/reception-appointments/list";
import { useReceptionAppointments } from "@/features/reception-appointments/use-reception-appointments";
import { formatDate, formatLongDate } from "@/lib/format";
import { ROUTES } from "@/lib/routes";
import { buildStoreDateTime, getStoreDateKey } from "@/lib/time";

const dateInputClass =
  "block min-h-11 rounded-[10px] border border-control bg-white px-3 text-ink tabular-nums focus:border-lagoon focus:outline-none focus:ring-3 focus:ring-lagoon/20";

function updateListFilter(key: "date" | "filter", value: string | null) {
  const params = new URLSearchParams(window.location.search);
  if (value) params.set(key, value);
  else params.delete(key);
  const query = params.toString();
  window.history.replaceState(null, "", query ? `${ROUTES.appointments}?${query}` : ROUTES.appointments);
}

export function ReceptionAppointmentsScreen() {
  const searchParams = useSearchParams();
  const [todayKey] = useState(() => getStoreDateKey(new Date()));
  const filter = resolveAppointmentFilter(searchParams.get("filter"));

  const dateKey = resolveDateKey(searchParams.get("date"), todayKey);
  const dayStart = buildStoreDateTime(dateKey, "12:00");

  const {
    rows: dayRows,
    hasData,
    isPending,
    isFetching,
    isForbidden,
    error,
    retry,
  } = useReceptionAppointments(dateKey);

  if (isForbidden) {
    return <ForbiddenState />;
  }

  const rows = sortByTime(dayRows, dateKey);
  const counts = countByFilter(rows, dateKey);
  const visibleRows = rows.filter((row) => matchesFilter(row.appointment, filter, dateKey));

  const title = dateKey === todayKey ? "Lịch hẹn hôm nay" : `Lịch hẹn ngày ${formatDate(dayStart)}`;

  return (
    <>
      <PageHeader title={title} description={`${formatLongDate(dayStart)}, toàn cửa hàng`}>
        <label className="grid gap-1 text-xs font-semibold text-muted">
          Ngày đang xem {formatDate(dayStart)}
          <input
            type="date"
            min={RECEPTION_MIN_DATE}
            max={RECEPTION_MAX_DATE}
            value={dateKey}
            onChange={(event) => updateListFilter("date", event.target.value)}
            className={dateInputClass}
          />
        </label>
        <ButtonLink href={ROUTES.booking}>
          <Icon name="calendar-plus" className="size-[18px]" />
          Đặt lịch thay khách
        </ButtonLink>
      </PageHeader>

      <div role="group" aria-label="Lọc lịch hẹn" className="mb-2 flex flex-wrap gap-2">
        {APPOINTMENT_FILTERS.map((item) => (
          <FilterChip
            key={item.value}
            active={filter === item.value}
            count={counts[item.value]}
            onClick={() => updateListFilter("filter", item.value === "all" ? null : item.value)}
          >
            {item.label}
          </FilterChip>
        ))}
      </div>
      <p className="mb-4 text-xs text-muted">Danh sách chưa gồm lịch đã hoàn tất và lịch đã hủy.</p>

      {error && (
        <div className="mb-4 flex flex-col items-start gap-3">
          <ErrorAlert error={error} className="w-full" />
          <Button variant="secondary" onClick={retry} loading={isFetching} loadingText="Đang tải lại…">
            Thử lại
          </Button>
        </div>
      )}

      {isPending ? (
        <Card>
          <div className="space-y-3 p-4">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        </Card>
      ) : hasData ? (
        <Card>
          {rows.length === 0 ? (
            <EmptyState
              icon="calendar"
              title="Không có lịch hẹn trong ngày này."
              description="Lịch hẹn của cửa hàng trong ngày sẽ hiện ở đây."
            />
          ) : visibleRows.length === 0 ? (
            <EmptyState
              icon="calendar"
              title="Không có lịch hẹn trong nhóm này."
              description="Chọn nhóm khác để xem các lịch hẹn còn lại."
            />
          ) : (
            <ReceptionAppointmentsTable rows={visibleRows} dateKey={dateKey} filter={filter} />
          )}
        </Card>
      ) : null}
    </>
  );
}
