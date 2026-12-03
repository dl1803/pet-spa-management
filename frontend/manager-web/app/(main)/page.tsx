// app/(main)/page.tsx
import { DashboardScreen } from "@/features/dashboard/screens/dashboard-screen";

export const metadata = { title: "Tổng quan" };

export default function Page() {
  return <DashboardScreen />;
}
