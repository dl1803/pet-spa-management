"use client";

import { ButtonLink } from "@/components/ui/button";
import { BookingGuide, HotelRates } from "@/features/home/components/booking-guide";
import { ServiceCatalogSection } from "@/features/home/components/service-catalog-section";
import { CurrentAppointment } from "@/features/home/components/current-appointment";
import { useMe } from "@/lib/queries/me";
import { ROUTES } from "@/lib/routes";
import { STORE_ADDRESS, STORE_HOTLINE, STORE_HOURS } from "@/lib/store-info";

export function HomeScreen() {
  const { data: me } = useMe();
  return (
    <>
      <div className="relative isolate mb-8 overflow-hidden rounded-panel border border-line bg-oat px-5 py-8 min-[781px]:min-h-60 min-[781px]:px-10 min-[781px]:py-12">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 -z-10 hidden w-[46%] bg-[url(/petspa-portrait.webp)] bg-cover bg-top [mask-image:linear-gradient(90deg,transparent,black_28%)] min-[781px]:block"
        />
        {me?.fullName && <p className="mb-2 font-semibold text-lagoon-700">Chào {me.fullName}</p>}
        <h1 className="max-w-[23ch] font-display text-[clamp(26px,3.2vw,38px)] leading-[1.14] font-bold">Bé cần tắm, cắt tỉa hay ở lại vài đêm?</h1>
        <p className="mt-3 max-w-[39ch] text-[15px] leading-relaxed text-muted">Xem giá theo loài và nhóm kích cỡ của bé.</p>
        <div className="mt-5 flex flex-wrap gap-3">
          <ButtonLink href={ROUTES.spaBooking}>Đặt lịch spa</ButtonLink>
          <ButtonLink href={ROUTES.hotelBooking} variant="secondary">Đặt lưu trú</ButtonLink>
        </div>
      </div>
      <CurrentAppointment />
      <ServiceCatalogSection />
      <div className="mt-7 grid grid-cols-1 items-start gap-6 min-[1000px]:grid-cols-2">
        <HotelRates />
        <BookingGuide />
      </div>
      {(STORE_ADDRESS || STORE_HOTLINE || STORE_HOURS) && (
        <footer aria-label="Thông tin cửa hàng" className="mt-6 flex flex-wrap gap-5 border-t border-line pt-4 text-sm text-muted">
          {STORE_ADDRESS && <span>{STORE_ADDRESS}</span>}
          {STORE_HOTLINE && <span>Hotline {STORE_HOTLINE}</span>}
          {STORE_HOURS && <span>Giờ mở cửa: {STORE_HOURS}</span>}
        </footer>
      )}
    </>
  );
}
