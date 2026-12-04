import { PetAvatar } from "@/components/domain/pet-avatar";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import type { ReturnListItem } from "@/features/reception-check-out/check-out";
import { formatDate, formatTime } from "@/lib/format";
import { ROUTES, withQuery } from "@/lib/routes";
import { getStoreDateKey } from "@/lib/time";

export function ReturnList({ items, todayKey }: { items: ReturnListItem[]; todayKey: string }) {
  if (items.length === 0) {
    return (
      <Card>
        <EmptyState
          icon="handover"
          title="Không có lịch đến hạn trả"
          description="Không có thú cưng nào đến hạn hôm nay hoặc quá ngày trả. Nếu khách đón sớm, hãy mở chi tiết lịch lưu trú để trả thú cưng."
        />
      </Card>
    );
  }
  return (
    <Card>
      <CardHeader title="Lịch đến hạn trả" />
      <ul>
        {items.map(({ appointment, pet, cage }) => {
          const { plannedCheckOut } = appointment;
          const overdue = !!plannedCheckOut && getStoreDateKey(plannedCheckOut) < todayKey;
          const returnTime = plannedCheckOut
            ? `${formatTime(plannedCheckOut)}, ${formatDate(plannedCheckOut)}`
            : "—";

          return (
            <li key={appointment.appointmentId} className="flex items-center gap-3 border-b border-line-soft px-5 py-3.5 last:border-b-0 max-[640px]:flex-wrap">
              <PetAvatar species={pet.species} size="md" />
              <div className="min-w-0 grow">
                <div className="font-semibold">{pet.name}</div>
                <div className="break-words text-xs text-muted">
                  {`${cage !== null ? `Chuồng ${cage.code}. ` : ""}Chủ: ${appointment.customerName ?? "—"}`}
                </div>
              </div>
              <div className="text-xs text-muted">
                {overdue && <p className="font-semibold text-danger">Quá ngày trả</p>}
                <p>Trả dự kiến {returnTime}</p>
              </div>
              <ButtonLink
                variant="secondary"
                size="sm"
                href={withQuery(ROUTES.checkOut, { appointmentId: appointment.appointmentId })}
                aria-label={`Trả thú cưng ${pet.name}`}
              >
                Chọn
              </ButtonLink>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
