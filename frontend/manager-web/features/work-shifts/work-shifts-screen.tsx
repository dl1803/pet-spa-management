"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { useIsMutating, useQuery } from "@tanstack/react-query";
import { ErrorAlert } from "@/components/feedback/error-alert";
import { Button } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { listWorkShifts } from "@/lib/api/endpoints/management-settings";
import { listStaff } from "@/lib/api/endpoints/staff";
import type { Staff, WorkShift } from "@/lib/api/types";
import { formatDate, formatTimeRange } from "@/lib/format";
import { staffKeys } from "@/lib/queries/staff";
import { ROUTES, withQuery } from "@/lib/routes";
import { addDaysToDateKey, buildStoreDateTime, getStoreDateKey } from "@/lib/time";
import { ShiftForm, WORK_SHIFT_MUTATION } from "./shift-form";

const WEEKDAYS = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];

function monday(date: string) {
  const day = new Date(`${date}T00:00:00Z`).getUTCDay();
  return addDaysToDateKey(date, -((day + 6) % 7));
}

function readWeek(raw: string | null, today: string) {
  if (raw && /^\d{4}-\d{2}-\d{2}$/.test(raw) && raw >= "1001-01-01" && raw <= "9998-12-31") {
    const parsed = new Date(`${raw}T00:00:00Z`);
    if (Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === raw) return monday(raw);
  }
  return monday(today);
}

async function listActiveSpaStaff(signal: AbortSignal) {
  const staff: Staff[] = [];
  for (let page = 1; ; page++) {
    const result = await listStaff({ page, pageSize: 100 }, signal);
    staff.push(...result.items.filter((item) => item.staffRole === "SpaStaff" && item.isActive));
    if (!result.items.length || result.page * result.pageSize >= result.total) return staff;
  }
}

export function WorkShiftsScreen() {
  const params = useSearchParams();
  const [today] = useState(() => getStoreDateKey(new Date()));
  const week = readWeek(params.get("week"), today);
  return <WeekSchedule key={week} week={week} today={today} />;
}

function WeekSchedule({ week, today }: { week: string; today: string }) {
  const end = addDaysToDateKey(week, 7);
  const days = WEEKDAYS.map((label, index) => ({ label, date: addDaysToDateKey(week, index) }));
  const staff = useQuery({ queryKey: [...staffKeys.all, "active-spa"], queryFn: ({ signal }) => listActiveSpaStaff(signal) });
  const shifts = useQuery({
    queryKey: ["work-shifts", week],
    queryFn: ({ signal }) => listWorkShifts(buildStoreDateTime(week, "00:00"), buildStoreDateTime(end, "00:00"), signal),
  });
  const saving = useIsMutating({ mutationKey: WORK_SHIFT_MUTATION }) > 0;
  const [selection, setSelection] = useState<WorkShift | "create" | null>(null);
  const error = staff.error ?? shifts.error;
  const ready = !!staff.data && !!shifts.data && !error;
  const weekHref = (days: number) => withQuery(ROUTES.workShifts, { week: addDaysToDateKey(week, days) });
  const navClass = "inline-flex min-h-[42px] items-center rounded-control border border-control bg-white px-4 text-sm font-semibold text-lagoon-700";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap justify-between gap-3">
        <div>
          <h1>Lịch làm việc nhân viên spa</h1>
          <p className="mt-1 text-muted">Ca làm quyết định mốc giờ còn chỗ và nhân viên được đề xuất.</p>
        </div>
        <Button disabled={saving || !ready || !staff.data?.length} onClick={() => setSelection("create")}>Thêm ca</Button>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Link className={navClass} href={weekHref(-7)}>Tuần trước</Link>
        <span className="font-semibold">Tuần {formatDate(buildStoreDateTime(week, "00:00"))} – {formatDate(buildStoreDateTime(days[6].date, "00:00"))}</span>
        <Link className={navClass} href={weekHref(7)}>Tuần sau</Link>
      </div>
      {error && (
        <div className="space-y-2">
          <ErrorAlert error={error} />
          <Button variant="secondary" onClick={() => void Promise.all([staff.refetch(), shifts.refetch()])}>Thử lại</Button>
        </div>
      )}
      {!ready && !error && <p role="status">Đang tải ca làm…</p>}
      {ready && (
        <Card>
          <div className="overflow-x-auto" role="region" aria-label="Ca làm trong tuần" tabIndex={0}>
            <table className="w-full min-w-[850px] border-collapse text-sm">
              <thead className="bg-mist">
                <tr>
                  <th scope="col" className="p-3 text-left">Nhân viên spa</th>
                  {days.map(({ date, label }) => <th scope="col" className="p-3" key={date}>{label} · {date.slice(8)}/{date.slice(5, 7)}</th>)}
                </tr>
              </thead>
              <tbody>
                {staff.data!.map((person) => (
                  <tr key={person.staffId} className="border-t border-line">
                    <th scope="row" className="p-3 text-left">{person.fullName}</th>
                    {days.map(({ date }) => {
                      const start = Date.parse(buildStoreDateTime(date, "00:00"));
                      const finish = Date.parse(buildStoreDateTime(addDaysToDateKey(date, 1), "00:00"));
                      const assigned = shifts.data!.filter((shift) => shift.staffId === person.staffId &&
                        Date.parse(shift.shiftStart) < finish && Date.parse(shift.shiftEnd) > start);
                      return (
                        <td key={date} className="p-2 text-center">
                          {assigned.length ? (
                            <div className="grid gap-1">
                              {assigned.map((shift) => (
                                <Button key={shift.shiftId} size="sm" disabled={saving}
                                  variant={typeof selection === "object" && selection?.shiftId === shift.shiftId ? "primary" : "secondary"}
                                  aria-label={`Sửa ca ${person.fullName}, ${formatDate(shift.shiftStart)}, ${formatTimeRange(shift.shiftStart, shift.shiftEnd)}`}
                                  onClick={() => setSelection(shift)}>
                                  {formatTimeRange(shift.shiftStart, shift.shiftEnd)}
                                </Button>
                              ))}
                            </div>
                          ) : "—"}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <CardBody>
            <p className="text-sm text-muted">{staff.data!.length ? "Chỉ hiện nhân viên spa đang hoạt động. Ô “—” là ngày không có ca." : "Chưa có nhân viên spa đang hoạt động."}</p>
          </CardBody>
        </Card>
      )}
      {ready && selection !== null ? (
        <ShiftForm key={selection === "create" ? selection : selection.shiftId}
          staff={staff.data!} shift={selection === "create" ? null : selection}
          defaultDate={today >= week && today < end ? today : week}
          onClose={() => setSelection(null)} />
      ) : ready && <p className="text-muted">Chọn một ca để sửa hoặc bấm Thêm ca. Phân công lại lịch đã xác nhận trước khi xóa phần ca có lịch.</p>}
    </div>
  );
}
