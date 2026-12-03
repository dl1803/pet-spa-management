import { Suspense } from "react";
import { PetFormScreen } from "@/features/pets/screens/pet-form-screen";

export const metadata = { title: "Thêm thú cưng" };

export default function Page() {
  return (
    <Suspense fallback={null}>
      <PetFormScreen />
    </Suspense>
  );
}

