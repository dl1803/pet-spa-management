import { Suspense } from "react";
import { ProfileScreen } from "@/features/profile/screens/profile-screen";

export const metadata = { title: "Hồ sơ cá nhân" };

export default function Page() {
  return (
    <Suspense fallback={null}>
      <ProfileScreen />
    </Suspense>
  );
}

