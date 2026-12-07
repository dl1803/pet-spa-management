import { Suspense } from "react";
import { HotelBookingScreen } from "@/features/booking/screens/hotel-booking-screen";

export const metadata = { title: "Đặt lịch lưu trú" };

export default function Page() {
  return (
    <Suspense fallback={null}>
      <HotelBookingScreen />
    </Suspense>
  );
}

