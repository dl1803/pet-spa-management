import { Suspense } from "react";
import { NotificationsScreen } from "@/features/notifications/screens/notifications-screen";

export const metadata = { title: "Thông báo" };

export default function Page() {
  return (
    <Suspense fallback={null}>
      <NotificationsScreen />
    </Suspense>
  );
}

