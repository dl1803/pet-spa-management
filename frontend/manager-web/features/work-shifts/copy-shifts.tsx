import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { ErrorAlert } from "@/components/feedback/error-alert";
import { createWorkShift } from "@/lib/api/endpoints/management-settings";
import { getErrorMessage } from "@/lib/api/errors";
import type { Staff } from "@/lib/api/types";
import { formatShortDate, formatTimeRange } from "@/lib/format";
import { useRefreshAppointments } from "@/lib/queries/appointments";
import { addDaysToDateKey } from "@/lib/time";
import { WORK_SHIFT_MUTATION } from "./shift-form";
import { loadShifts, planShiftCopies, type Shift } from "./work-shifts";

export function CopyShifts({ week, staff, target, onClose }: {
  week: string; staff: Staff[]; target: Shift[]; onClose: () => void;
}) {
  const client = useQueryClient();
  const refresh = useRefreshAppointments();
  const previous = addDaysToDateKey(week, -7);
  const source = useQuery({
    queryKey: ["work-shifts", previous],
    queryFn: ({ signal }) => loadShifts(previous, 7, signal),
  });
  const names = new Map(staff.map((item) => [item.staffId, item.fullName]));
  const plan = planShiftCopies(week, source.data ?? [], target, new Set(names.keys()));
  const [excluded, setExcluded] = useState(new Set<string>());
  const selected = plan.filter((row) => !row.skip && !excluded.has(row.sourceId));
  const copy = useMutation({
    mutationKey: WORK_SHIFT_MUTATION,
    mutationFn: async (rows: typeof selected) => {
      const failures: string[] = [];
      for (const row of rows) {
        try {
          await createWorkShift(row.staffId, { shiftStart: row.shiftStart, shiftEnd: row.shiftEnd });
        } catch (error) {
          failures.push(`${names.get(row.staffId)} · ${formatShortDate(row.shiftStart)} ${formatTimeRange(row.shiftStart, row.shiftEnd)} — ${getErrorMessage(error)}`);
        }
      }
      return { created: rows.length - failures.length, failures };
    },
    onSettled: () => Promise.all([client.invalidateQueries({ queryKey: ["work-shifts"] }), refresh()]),
  });
  const busy = copy.isPending;
  return (
    <Modal icon="calendar" title="Sao chép ca tuần trước" onClose={() => { if (!busy) onClose(); }}
      description={`Từ tuần ${formatShortDate(previous)} sang tuần ${formatShortDate(week)}. Giữ nguyên ca đã có và bỏ qua ca trùng.`}>
      <div className="px-6 py-4">
        {copy.data ? (
          <div role="status">
            <p>Đã tạo {copy.data.created} ca. Có {copy.data.failures.length} ca không tạo được.</p>
            <ul className="mt-2 grid gap-2 text-sm text-danger">
              {copy.data.failures.map((message) => <li key={message}>{message}</li>)}
            </ul>
          </div>
        ) : source.isError ? (
          <><ErrorAlert error={source.error} /><Button variant="secondary" onClick={() => void source.refetch()}>Thử lại</Button></>
        ) : source.isPending ? <p role="status">Đang tải ca…</p> : !plan.length ? (
          <p>Tuần trước chưa có ca làm.</p>
        ) : (
          <div className="max-h-[45vh] overflow-auto">
            {plan.map((row) => (
              <label key={row.sourceId} className="flex items-center gap-3 border-b border-line-soft py-3 text-sm">
                <input type="checkbox" disabled={busy || !!row.skip} checked={!row.skip && !excluded.has(row.sourceId)}
                  onChange={(event) => {
                    const next = new Set(excluded);
                    if (event.target.checked) next.delete(row.sourceId);
                    else next.add(row.sourceId);
                    setExcluded(next);
                  }} />
                <span className="grow">{names.get(row.staffId) ?? "Nhân viên cũ"}
                  <span className="block text-muted">{formatShortDate(row.shiftStart)} · {formatTimeRange(row.shiftStart, row.shiftEnd)}
                    {formatShortDate(row.shiftStart) !== formatShortDate(row.shiftEnd) && " (" + formatShortDate(row.shiftEnd) + ")"}
                  </span>
                </span>
                {row.skip && <span className="text-muted">{row.skip}</span>}
              </label>
            ))}
          </div>
        )}
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <Button variant="ghost" data-initial-focus disabled={busy} onClick={onClose}>{copy.data ? "Đóng" : "Hủy bỏ"}</Button>
          {!copy.data && plan.length > 0 && (
            <Button disabled={busy || !selected.length || source.isFetching || source.isError} onClick={() => copy.mutate(selected)}>
              {busy ? "Đang sao chép…" : `Tạo ${selected.length} ca`}
            </Button>
          )}
        </div>
      </div>
    </Modal>
  );
}
