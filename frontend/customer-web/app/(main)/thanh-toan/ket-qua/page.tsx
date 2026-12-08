import { Suspense } from "react";
import { PaymentReturnScreen } from "@/features/appointments/screens/payment-return-screen";

export const metadata = { title: "Kết quả thanh toán" };

export default function PaymentReturnPage() {
  return (
    <Suspense fallback={null}>
      <PaymentReturnScreen />
    </Suspense>
  );
}
