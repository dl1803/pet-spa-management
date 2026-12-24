"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { useIsMutating, useQuery } from "@tanstack/react-query";
import { ManagerResourceError } from "@/components/feedback/manager-resource-error";
import { Button } from "@/components/ui/button";
import { formatDate, formatShortDate, formatTimeRange } from "@/lib/format";
import { staffKeys } from "@/lib/queries/staff";
import { ROUTES, withQuery } from "@/lib/routes";
import { addDaysToDateKey, getStoreDateKey } from "@/lib/time";
import { CopyShifts } from "./copy-shifts";
import { ShiftForm, WORK_SHIFT_MUTATION } from "./shift-form";
import { loadShifts, loadSpaStaff, weekStart, type Shift } from "./work-shifts";

const linkClass = "rounded-control border border-control bg-white px-3 py-2 font-semibold text-lagoon-700";
const weekdays = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];

export function WorkShiftsScreen() {
  const search = useSearchParams();
  const week = weekStart(search.get("week"), getStoreDateKey(new Date()));
  return <WeeklySchedule key={week} week={week} />;
}

function WeeklySchedule({ week }: { week: string }) {
  const days = weekdays.map((_, index) => addDaysToDateKey(week, index));
  const staff = useQuery({ queryKey: [...staffKeys.all, "active-spa"], queryFn: ({ signal }) => loadSpaStaff(signal) });
  const shifts = useQuery({ queryKey: ["work-shifts", week], queryFn: ({ signal }) => loadShifts(week, 7, signal) });
  const saving = useIsMutating({ mutationKey: WORK_SHIFT_MUTATION }) > 0;
  const [copying, setCopying] = useState(false);
  const [editing, setEditing] = useState<Shift | "new" | null>(null);
  const ready = staff.isSuccess && shifts.isSuccess;
  const shiftsByStaffDay = new Map<string, Shift[]>();
  for (const shift of shifts.data ?? []) {
    for (const day of days) {
      const dayStart = Date.parse(day + "T00:00:00+07:00");
      if (Date.parse(shift.shiftStart) >= dayStart + 86_400_000 || Date.parse(shift.shiftEnd) <= dayStart) continue;
      const key = shift.staffId + "/" + day;
      const list = shiftsByStaffDay.get(key) ?? [];
      list.push(shift);
      shiftsByStaffDay.set(key, list);
    }
  }
  return (
    <section className="grid min-w-0 gap-5">
      <div>
        <h1>Lịch làm việc nhân viên spa</h1>
        <p className="text-muted">Ca làm quyết định mốc giờ còn chỗ và danh sách nhân viên được đề xuất.</p>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Link className={linkClass} href={withQuery(ROUTES.workShifts, { week: addDaysToDateKey(week, -7) })}>Tuần trước</Link>
        <strong>Tuần {formatShortDate(week)} – {formatDate(days[6])}</strong>
        <Link className={linkClass} href={withQuery(ROUTES.workShifts, { week: addDaysToDateKey(week, 7) })}>Tuần sau</Link>
        {ready && staff.data.length > 0 && (
          <Button variant="secondary" disabled={saving || shifts.isFetching} onClick={() => setCopying(true)}>
            Sao chép tuần trước
          </Button>
        )}
        {ready && staff.data.length > 0 && <Button disabled={saving} onClick={() => setEditing("new")}>Thêm ca</Button>}
      </div>
      {shifts.isError && <ManagerResourceError error={shifts.error} retry={() => void shifts.refetch()} unavailable="Máy chủ chưa hỗ trợ lịch ca làm. Chưa thể xem, thêm, sửa hoặc xóa ca." />}
      {staff.isError && <ManagerResourceError error={staff.error} retry={() => void staff.refetch()} />}
      {(staff.isPending || shifts.isPending) && <p role="status">Đang tải lịch làm việc…</p>}
      {staff.isSuccess && !staff.data.length && <p>Chưa có nhân viên spa đang hoạt động.</p>}
      {staff.isSuccess && staff.data.length > 0 && (
        ready ? (
          <div role="region" aria-label="Ca làm trong tuần" tabIndex={0} className="min-w-0 overflow-x-auto rounded-panel border border-line bg-white">
            <table className="w-full min-w-[760px] text-left">
              <caption className="p-3 text-left text-xs text-muted">Ca làm theo tuần · Giờ cửa hàng (UTC+7)</caption>
              <thead className="bg-oat"><tr>
                <th scope="col" className="p-3">Nhân viên spa</th>
                {days.map((day, index) => <th scope="col" key={day} className="p-2 text-center">{weekdays[index]}<br />{formatShortDate(day)}</th>)}
              </tr></thead>
              <tbody>{staff.data.map((member) => (
                <tr key={member.staffId} className="border-t border-line-soft">
                  <th scope="row" className="p-3">{member.fullName}</th>
                  {days.map((day) => {
                    const assigned = shiftsByStaffDay.get(member.staffId + "/" + day) ?? [];
                    return <td key={day} className="p-2 text-center">{assigned.length === 0 ? "—" : assigned.map((shift) => (
                      <button key={shift.shiftId} type="button" disabled={saving} aria-label={`Sửa ca ${member.fullName}, ${formatDate(shift.shiftStart)}, ${formatTimeRange(shift.shiftStart, shift.shiftEnd)}`} className="mx-auto my-1 block rounded-control bg-lagoon-50 px-2 py-1 text-lagoon-800" onClick={() => setEditing(shift)}>
                        {getStoreDateKey(shift.shiftStart) !== day && formatShortDate(shift.shiftStart) + " · "}{formatTimeRange(shift.shiftStart, shift.shiftEnd)}
                        {getStoreDateKey(shift.shiftEnd) !== day && " (" + formatShortDate(shift.shiftEnd) + ")"}
                      </button>
                    ))}</td>;
                  })}
                </tr>
              ))}</tbody>
            </table>
          </div>
        ) : shifts.isError && <div><h2>Nhân viên spa đang hoạt động</h2><ul className="list-inside list-disc">{staff.data.map((member) => <li key={member.staffId}>{member.fullName}</li>)}</ul></div>
      )}
      {copying && staff.data && shifts.data && (
        <CopyShifts week={week} staff={staff.data} target={shifts.data} onClose={() => setCopying(false)} />
      )}
      {ready && editing && <ShiftForm week={week} staff={staff.data} initial={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} />}
    </section>
  );
}
