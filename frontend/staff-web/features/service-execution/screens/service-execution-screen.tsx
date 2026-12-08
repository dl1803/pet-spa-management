"use client";

import { useStoreToday } from "@/lib/use-store-clock";

// SW-11 Thực hiện dịch vụ – UI-Screens.md

import { useParams, useRouter } from "next/navigation";
import { ErrorAlert } from "@/components/feedback/error-alert";
import { ForbiddenState } from "@/components/feedback/forbidden-state";
import { ButtonLink, Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { ExecutionWorkspace } from "@/features/service-execution/components/execution-workspace";
import { isForbiddenError, toApiError } from "@/lib/api/errors";
import { useAppointment, useAppointmentPhotos } from "@/lib/queries/appointments";
import { usePet } from "@/lib/queries/pets";
import { ROUTES } from "@/lib/routes";

// Chi tiết lịch đang Received/InProgress làm mới 30 giây, chỉ khi tab đang hiển thị (Frontend-Architecture mục 5.1) (Đề xuất).
const EXECUTION_REFETCH_MS = 30_000;

function NotFound() {
  return (
    <EmptyState
      icon="clipboard"
      title="Không tìm thấy lịch hẹn"
      description="Lịch hẹn không tồn tại hoặc không thuộc phạm vi được phân công cho bạn."
      action={
        <ButtonLink href={ROUTES.appointments} variant="secondary">
          Về danh sách lịch hẹn
        </ButtonLink>
      }
    />
  );
}

function LiveExecution({ appointmentId }: { appointmentId: string }) {
  const router = useRouter();
  const todayKey = useStoreToday();
  const detail = useAppointment(appointmentId, { refetchInterval: EXECUTION_REFETCH_MS });
  const pet = usePet(detail.data?.petId ?? null);
  const photos = useAppointmentPhotos(appointmentId);

  if (detail.isPending) {
    return (
      <div>
        <Skeleton className="mb-4 h-24 w-full rounded-[28px]" />
        <Skeleton className="h-64 w-full rounded-2xl" />
      </div>
    );
  }

  if (isForbiddenError(detail.error)) return <ForbiddenState />;
  if (detail.error && toApiError(detail.error).status === 404) return <NotFound />;
  if (detail.error && !detail.data) {
    return <ErrorAlert error={detail.error} />;
  }

  if (!detail.data) return null;

  if (pet.isPending) {
    return (
      <div>
        <Skeleton className="mb-4 h-24 w-full rounded-[28px]" />
        <Skeleton className="h-64 w-full rounded-2xl" />
      </div>
    );
  }

  if (!pet.data) {
    return (
      <div className="flex flex-col items-start gap-3">
        <ErrorAlert error={pet.error} className="w-full" />
        <Button variant="secondary" onClick={() => void pet.refetch()}>
          Thử lại
        </Button>
      </div>
    );
  }

  return (
    <ExecutionWorkspace
      key={appointmentId}
      data={{ appointment: detail.data, pet: pet.data, photos: photos.isError ? undefined : photos.data }}
      photoListFailed={photos.isError && !photos.isFetching}
      reloadPhotos={async () => (await photos.refetch({ cancelRefetch: false })).isSuccess}
      todayKey={todayKey}
      onCompleted={() => router.push(ROUTES.workHistory)}
    />
  );
}

export function ServiceExecutionScreen() {
  const { appointmentId } = useParams<{ appointmentId: string }>();

  return <LiveExecution key={appointmentId} appointmentId={appointmentId} />;
}
