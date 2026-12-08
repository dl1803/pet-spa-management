import { StaffProfileScreen } from "@/features/staff-profile/screens/staff-profile-screen";
import { RoleGate } from "@/lib/auth/role-gate";

export const metadata = { title: "Hồ sơ cá nhân" };

export default function Page() {
  return (
    <RoleGate allow={["Receptionist", "SpaStaff"]}>
      <StaffProfileScreen />
    </RoleGate>
  );
}
