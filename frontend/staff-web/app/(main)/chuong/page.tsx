import { CagesScreen } from "@/features/reception-cages/screens/cages-screen";
import { RoleGate } from "@/lib/auth/role-gate";

export const metadata = { title: "Chuồng" };

export default function Page() {
  return (
    <RoleGate allow={["Receptionist"]}>
      <CagesScreen />
    </RoleGate>
  );
}
