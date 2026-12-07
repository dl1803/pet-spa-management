import { Suspense } from "react";
import { CustomersScreen } from "@/features/reception-customers/screens/customers-screen";

export const metadata = { title: "Khách hàng" };

export default function CustomersPage() {
  return (
    <Suspense fallback={null}>
      <CustomersScreen />
    </Suspense>
  );
}

