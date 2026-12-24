"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Alert } from "@/components/feedback/alert";
import { ErrorAlert } from "@/components/feedback/error-alert";
import { useToast } from "@/components/feedback/toast";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Drawer } from "@/components/ui/drawer";
import { Field } from "@/components/ui/field";
import { Input, Select } from "@/components/ui/input";
import type { Staff } from "@/lib/api/types";
import { formatTime } from "@/lib/format";
import { createWorkShift, deleteWorkShift, updateWorkShift } from "@/lib/api/endpoints/management-settings";
import { useRefreshAppointments } from "@/lib/queries/appointments";
import { ROUTES, withQuery } from "@/lib/routes";
import { buildStoreDateTime, getStoreDateKey } from "@/lib/time";
import { validateShift, weekStart, type Shift } from "./work-shifts";

export const WORK_SHIFT_MUTATION = ["save-work-shift"] as const;

export function ShiftForm({ week, staff, initial, onClose }: { week: string; staff: Staff[]; initial?: Shift; onClose: () => void }) {
  const [staffId, setStaffId] = useState(initial?.staffId ?? "");
  const today = getStoreDateKey(new Date());
  const [date, setDate] = useState(initial ? getStoreDateKey(initial.shiftStart) : weekStart(today, week) === week ? today : week);
  const [start, setStart] = useState(initial ? formatTime(initial.shiftStart) : "09:00");
  const [end, setEnd] = useState(initial ? formatTime(initial.shiftEnd) : "17:00");
  const [endDate, setEndDate] = useState(initial ? getStoreDateKey(initial.shiftEnd) : date);
  const [deleting, setDeleting] = useState(false);
  const queryClient = useQueryClient();
  const refreshAppointments = useRefreshAppointments();
  const router = useRouter();
  const toast = useToast();
  const change = useMutation({
    mutationKey: WORK_SHIFT_MUTATION,
    mutationFn: async (action: "save" | "delete") => {
      if (action === "delete") {
        if (initial) await deleteWorkShift(initial.shiftId);
        return;
      }
      const times = { shiftStart: buildStoreDateTime(date, start), shiftEnd: buildStoreDateTime(endDate, end) };
      return initial ? updateWorkShift(initial.shiftId, times) : createWorkShift(staffId, times);
    },
    onSuccess: async (_, action) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["work-shifts"] }),
        refreshAppointments(),
      ]);
      toast.showSuccess(action === "delete" ? "Đã xóa ca làm." : "Đã lưu ca làm.");
      onClose();
      if (action === "save" && weekStart(date, week) !== week) router.push(withQuery(ROUTES.workShifts, { week: weekStart(date, week) }));
    },
    onError: (error) => {
      if (error.status === 404) void queryClient.invalidateQueries({ queryKey: ["work-shifts"] });
    },
    onSettled: () => setDeleting(false),
  });
  const staffError = staffId && !staff.some((member) => member.staffId === staffId)
    ? "Vui lòng chọn nhân viên spa đang hoạt động."
    : undefined;
  const timeError = staffId ? validateShift(staffId, date, start, end, endDate) ?? undefined : undefined;
  const canSave = !!staffId && !staffError && !timeError;
  const conflict = change.error?.code === "SHIFT_HAS_APPOINTMENTS"
    ? "Còn lịch hẹn đã xác nhận trong ca này, hãy phân công lại trước."
    : change.error?.code === "SHIFT_OVERLAP" ? "Nhân viên đã có ca trong khoảng này." : null;
  return (
    <Drawer size="narrow" title={initial ? "Sửa ca làm" : "Thêm ca làm"} onClose={() => { if (!change.isPending) onClose(); }}>
      <form className="grid gap-4 overflow-y-auto p-6" onChange={() => change.reset()} onSubmit={(event) => {
        event.preventDefault();
        if (canSave && !change.isPending && !conflict) change.mutate("save");
      }}>
        {conflict ? <Alert tone="warn" role="alert">{conflict}</Alert> : <ErrorAlert error={change.error} />}
        <fieldset disabled={change.isPending} className="grid gap-4">
          <Field id="shift-staff" label="Nhân viên spa" required hint={!staffId ? "Chọn nhân viên để lưu ca làm." : undefined} error={staffError}>
            <Select id="shift-staff" required aria-invalid={!!staffError} aria-describedby={staffError ? "shift-staff-error" : !staffId ? "shift-staff-hint" : undefined} value={staffId} disabled={!!initial} onChange={(event) => setStaffId(event.target.value)}>
              <option value="">Chọn nhân viên</option>
              {staff.map((member) => <option key={member.staffId} value={member.staffId}>{member.fullName}</option>)}
            </Select>
          </Field>
          <Field id="shift-day" label="Ngày làm việc"><Input id="shift-day" type="date" required value={date} onChange={(event) => { const next = event.target.value; if (endDate === date || endDate < next) setEndDate(next); setDate(next); }} /></Field>
          <Field id="shift-start" label="Từ"><Input id="shift-start" type="time" required value={start} onChange={(event) => setStart(event.target.value)} /></Field>
          <Field id="shift-end-day" label="Ngày kết thúc"><Input id="shift-end-day" type="date" required value={endDate} onChange={(event) => setEndDate(event.target.value)} /></Field>
          <Field id="shift-end" label="Đến" error={timeError}><Input id="shift-end" aria-invalid={!!timeError} aria-describedby={timeError ? "shift-end-error" : undefined} type="time" required value={end} onChange={(event) => setEnd(event.target.value)} /></Field>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={!canSave || !!conflict}>Lưu ca</Button>
            {initial && <Button variant="danger" onClick={() => setDeleting(true)}>Xóa ca</Button>}
            <Button variant="ghost" onClick={onClose}>Hủy bỏ</Button>
          </div>
        </fieldset>
      </form>
      {deleting && <ConfirmDialog tone="danger" icon="calendar" title="Xóa ca làm?" description="Ca này sẽ được gỡ khỏi lịch làm việc của nhân viên." confirmLabel="Xóa ca" disabled={change.isPending} onCancel={() => setDeleting(false)} onConfirm={() => change.mutate("delete")} />}
    </Drawer>
  );
}
