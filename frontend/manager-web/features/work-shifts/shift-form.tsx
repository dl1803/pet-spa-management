"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ErrorAlert } from "@/components/feedback/error-alert";
import { useToast } from "@/components/feedback/toast";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Field } from "@/components/ui/field";
import { Input, Select } from "@/components/ui/input";
import { createWorkShift, deleteWorkShift, updateWorkShift } from "@/lib/api/endpoints/management-settings";
import { toApiError } from "@/lib/api/errors";
import type { Staff, WorkShift } from "@/lib/api/types";
import { formatTime } from "@/lib/format";
import { useRefreshAppointments } from "@/lib/queries/appointments";
import { buildStoreDateTime, getStoreDateKey } from "@/lib/time";

export const WORK_SHIFT_MUTATION = ["save-work-shift"] as const;

export function ShiftForm({ staff, shift, defaultDate, onClose }: {
  staff: Staff[];
  shift: WorkShift | null;
  defaultDate: string;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const refreshAppointments = useRefreshAppointments();
  const { showSuccess } = useToast();
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    formRef.current?.focus();
  }, []);
  const [date, setDate] = useState(shift ? getStoreDateKey(shift.shiftStart) : defaultDate);
  const [endDate, setEndDate] = useState(shift ? getStoreDateKey(shift.shiftEnd) : defaultDate);
  const [formError, setFormError] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const mutation = useMutation({
    mutationKey: WORK_SHIFT_MUTATION,
    mutationFn: async (action: { remove: true } | { staffId: string; shiftStart: string; shiftEnd: string }) => {
      if ("remove" in action) {
        if (shift) await deleteWorkShift(shift.shiftId);
        return;
      }
      const { staffId, ...times } = action;
      await (shift ? updateWorkShift(shift.shiftId, times) : createWorkShift(staffId, times));
    },
    onSuccess: async (_, action) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["work-shifts"] }),
        refreshAppointments(),
      ]);
      showSuccess("remove" in action ? "Đã xóa ca làm." : "Đã lưu ca làm.");
      onClose();
    },
    onError: (error) => {
      setConfirmDelete(false);
      if (toApiError(error).status === 404) void queryClient.invalidateQueries({ queryKey: ["work-shifts"] });
    },
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (mutation.isPending) return;
    const data = new FormData(event.currentTarget);
    const shiftStart = buildStoreDateTime(date, String(data.get("startTime")));
    const shiftEnd = buildStoreDateTime(endDate, String(data.get("endTime")));
    if (Date.parse(shiftEnd) <= Date.parse(shiftStart)) {
      setFormError("Giờ kết thúc phải sau giờ bắt đầu.");
      return;
    }
    const staffId = shift?.staffId ?? String(data.get("staff"));
    if (!staff.some((person) => person.staffId === staffId)) {
      setFormError("Chọn nhân viên spa đang hoạt động.");
      return;
    }
    mutation.mutate({ staffId, shiftStart, shiftEnd });
  }

  const code = mutation.error ? toApiError(mutation.error).code : undefined;
  const shiftError = code === "SHIFT_HAS_APPOINTMENTS"
    ? "Còn lịch hẹn đã xác nhận trong phần ca bị ảnh hưởng. Hãy phân công lại trước."
    : code === "SHIFT_OVERLAP" ? "Nhân viên đã có ca trong khoảng này." : "";
  const error = formError || shiftError;

  return (
    <Card>
      <CardHeader title={shift ? "Sửa ca" : "Thêm ca"} />
      <CardBody>
        <form ref={formRef} tabIndex={-1} aria-label={shift ? "Sửa ca làm" : "Thêm ca làm"} onSubmit={submit} onChange={() => {
          setFormError("");
          if (!mutation.isPending) mutation.reset();
        }}>
          <fieldset disabled={mutation.isPending} className="space-y-4">
            {error && <p id="shift-error" role="alert" className="text-danger">{error}</p>}
            {!error && <ErrorAlert error={mutation.error} />}
            <Field id="shift-staff" label="Nhân viên spa" required>
              <Select id="shift-staff" name="staff" required defaultValue={shift?.staffId ?? ""} disabled={!!shift}>
                <option value="" disabled>Chọn nhân viên spa</option>
                {staff.map((person) => <option key={person.staffId} value={person.staffId}>{person.fullName}</option>)}
              </Select>
            </Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field id="shift-start-date" label="Ngày bắt đầu" required>
                <Input id="shift-start-date" type="date" value={date} required onChange={(event) => {
                  const next = event.target.value;
                  if (endDate === date || endDate < next) setEndDate(next);
                  setDate(next);
                }} />
              </Field>
              <Field id="shift-start-time" label="Từ" required>
                <Input id="shift-start-time" type="time" name="startTime" defaultValue={shift ? formatTime(shift.shiftStart) : "09:00"} required />
              </Field>
              <Field id="shift-end-date" label="Ngày kết thúc" required>
                <Input id="shift-end-date" type="date" value={endDate} min={date} required onChange={(event) => setEndDate(event.target.value)} />
              </Field>
              <Field id="shift-end-time" label="Đến" required>
                <Input id="shift-end-time" type="time" name="endTime" defaultValue={shift ? formatTime(shift.shiftEnd) : "17:00"} required
                  aria-invalid={error ? true : undefined} aria-describedby={error ? "shift-error" : undefined} />
              </Field>
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              {shift && <Button variant="danger" onClick={() => setConfirmDelete(true)}>Xóa ca</Button>}
              <Button variant="secondary" onClick={onClose}>Hủy bỏ</Button>
              <Button type="submit" disabled={!!error}>{mutation.isPending ? "Đang xử lý…" : "Lưu ca"}</Button>
            </div>
          </fieldset>
        </form>
      </CardBody>
      {confirmDelete && (
        <ConfirmDialog icon="calendar" tone="danger" title="Xóa ca làm này?"
          description="Ca sẽ không còn được dùng để tính khung giờ và đề xuất nhân viên."
          confirmLabel="Xóa ca" disabled={mutation.isPending}
          onConfirm={() => mutation.mutate({ remove: true })} onCancel={() => setConfirmDelete(false)} />
      )}
    </Card>
  );
}
