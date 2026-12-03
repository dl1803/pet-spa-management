// app/(main)/lich-hen/[appointmentId]/page.tsx
import { Suspense } from "react";
import { AppointmentDetailScreen } from "@/features/appointments/screens/appointment-detail-screen";

export const metadata = { title: "Chi tiết lịch hẹn" };

export default function Page({ params, searchParams }: PageProps<"/lich-hen/[appointmentId]">) {
  return (
    <Suspense fallback={<p role="status" aria-busy="true" className="text-muted">Đang tải lịch hẹn…</p>}>
      {Promise.all([params, searchParams]).then(([{ appointmentId }, { list }]) => (
        <AppointmentDetailScreen appointmentId={appointmentId} listSearch={typeof list === "string" ? list : undefined} />
      ))}
    </Suspense>
  );
}
