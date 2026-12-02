import { ServiceCatalogScreen } from "@/features/service-catalog/screens/service-catalog-screen";
import { RoleGate } from "@/lib/auth/role-gate";

export default function Page() {
  return (
    <RoleGate allow={["Receptionist", "SpaStaff"]}>
      <ServiceCatalogScreen />
    </RoleGate>
  );
}
