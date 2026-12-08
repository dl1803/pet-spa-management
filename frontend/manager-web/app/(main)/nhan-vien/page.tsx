import { Suspense } from "react";
import { StaffScreenFallback } from "@/features/staff/components/staff-screen-fallback";
import { StaffScreen } from "@/features/staff/screens/staff-screen";

export const metadata = { title: "Nhân viên" };

export default function Page() {
  return (
    <Suspense fallback={<StaffScreenFallback />}>
      <StaffScreen />
    </Suspense>
  );
}
