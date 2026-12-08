import type { ReactNode } from "react";
import { RoleGate } from "@/lib/auth/role-gate";

export default function CustomersLayout({ children }: { children: ReactNode }) {
  return <RoleGate allow={["Receptionist"]}>{children}</RoleGate>;
}
