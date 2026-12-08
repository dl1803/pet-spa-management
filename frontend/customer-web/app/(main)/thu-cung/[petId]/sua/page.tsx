import { Suspense } from "react";
import { PetFormScreen } from "@/features/pets/screens/pet-form-screen";

export const metadata = { title: "Sửa hồ sơ thú cưng" };

export default function Page() {
  return (
    <Suspense fallback={null}>
      <PetFormScreen />
    </Suspense>
  );
}

