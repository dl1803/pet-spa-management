import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { PetAvatar } from "@/components/domain/pet-avatar";
import { StatusBadge } from "@/components/domain/status-badge";
import { ErrorAlert } from "@/components/feedback/error-alert";
import { ForbiddenState } from "@/components/feedback/forbidden-state";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { getHotelEvent, getRowTime, loadReceptionAppointments, RECEPTION_LIST_REFETCH_MS } from "@/features/reception-appointments/list";
import { isForbiddenError } from "@/lib/api/errors";
import type { Appointment } from "@/lib/api/types";
import { formatTime } from "@/lib/format";
import { appointmentKeys } from "@/lib/queries/appointments";
import { usePet } from "@/lib/queries/pets";
import { ROUTES, withQuery } from "@/lib/routes";

function DayAppointment({ item, day, selected }: { item: Appointment; day: string; selected: boolean }) {
  const pet = usePet(item.petId);
  const time = getRowTime(item, day);
  const event = getHotelEvent(item, day);
  const receivable = item.status === "Received" || (item.status === "Confirmed" && event !== "checkOut");
  const href = receivable ? withQuery(ROUTES.checkIn, { appointmentId: item.appointmentId })
    : event === "checkOut" && item.status === "InStay" ? withQuery(ROUTES.checkOut, { appointmentId: item.appointmentId })
    : withQuery(ROUTES.appointmentDetail(item.appointmentId), { date: day });
  return (
    <Link href={href} aria-current={selected ? "page" : undefined}
      className={`flex min-h-11 flex-wrap items-center gap-3 rounded-control border px-3 py-2 hover:border-lagoon ${selected ? "border-lagoon bg-lagoon-25" : "border-line"}`}>
      <span className="text-xs font-semibold tabular-nums">{time ? formatTime(time) : "—"}<br />
        {event === "checkOut" ? "Trả" : item.type === "Hotel" ? "Lưu trú" : "Spa"}</span>
      {pet.data && <PetAvatar species={pet.data.species} size="sm" />}
      <span className="min-w-[90px] flex-1 wrap-anywhere"><strong className="block">{item.petName || pet.data?.name || "Thú cưng"}</strong>
        <span className="text-xs text-muted">{item.customerName}</span></span>
      <StatusBadge status={item.status} />
    </Link>
  );
}

export function DayAppointments({ day, selectedId }: { day: string; selectedId: string | null }) {
  const list = useQuery({
    queryKey: [...appointmentKeys.all, "reception-day", day],
    queryFn: () => loadReceptionAppointments(day),
    refetchInterval: RECEPTION_LIST_REFETCH_MS,
  });
  const rows = [...(list.data ?? [])].sort((a, b) =>
    Date.parse(getRowTime(a, day) ?? "") - Date.parse(getRowTime(b, day) ?? "") || a.appointmentId.localeCompare(b.appointmentId));
  return (
    <Card>
      <CardHeader title="Lịch hẹn hôm nay" />
      <CardBody>
        {isForbiddenError(list.error) ? <ForbiddenState /> : list.isError ? (
          <div className="space-y-2"><ErrorAlert error={list.error} />
            <Button variant="secondary" onClick={() => void list.refetch()}>Thử lại</Button>
          </div>
        ) : list.isPending ? <p role="status">Đang tải lịch hẹn…</p> : rows.length ? (
          <ul className="grid gap-2">
            {rows.map((item) => <li key={item.appointmentId}><DayAppointment item={item} day={day} selected={selectedId === item.appointmentId} /></li>)}
          </ul>
        ) : <p className="text-muted">Không có lịch hẹn trong ngày này.</p>}
      </CardBody>
    </Card>
  );
}
