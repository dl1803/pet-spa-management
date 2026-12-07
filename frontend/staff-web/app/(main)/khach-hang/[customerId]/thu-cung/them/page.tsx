import { Suspense } from "react";
import { PetProfileScreen } from "@/features/reception-customers/screens/pet-profile-screen";

export const metadata = { title: "Tạo hồ sơ thú cưng" };

export default function PetProfilePage() {
  return (
    <Suspense fallback={null}>
      <PetProfileScreen />
    </Suspense>
  );
}

