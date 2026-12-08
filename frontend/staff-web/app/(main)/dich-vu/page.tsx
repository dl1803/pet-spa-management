import { Suspense } from "react";
import { ServiceCatalogScreen } from "@/features/service-catalog/screens/service-catalog-screen";
import { RoleGate } from "@/lib/auth/role-gate";

export const metadata = { title: "Dịch vụ" };

export default function Page() {
  return (
    <RoleGate allow={["Receptionist", "SpaStaff"]}>
      <Suspense fallback={null}><ServiceCatalogScreen /></Suspense>
    </RoleGate>
  );
}
