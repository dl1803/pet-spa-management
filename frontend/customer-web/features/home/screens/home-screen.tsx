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
      <section className="-mt-7 mb-10 bg-white [clip-path:inset(0_-100vw)] [box-shadow:0_0_0_100vw_white] max-[980px]:-mt-5">
        <div className="grid items-center gap-6 py-10 max-md:text-center md:grid-cols-2 lg:py-14">
          <div className="min-w-0">
            {me?.fullName && <p className="mb-3 text-[17px] font-medium wrap-anywhere">Chào {me.fullName}</p>}
            <h1 className="text-[clamp(40px,5vw,72px)] leading-[1.1]">Spa và lưu trú<br />cho thú cưng</h1>
            <p className="mt-4 text-[17px] text-muted">Xem giá theo loài và kích cỡ của bé.</p>
            <div className="mt-6 flex flex-wrap gap-3 max-md:justify-center">
              <ButtonLink href={ROUTES.spaBooking}>Đặt lịch spa</ButtonLink>
              <ButtonLink href={ROUTES.hotelBooking} variant="secondary">Đặt lưu trú</ButtonLink>
            </div>
          </div>
          <div aria-hidden="true" className="mx-auto aspect-[3/2] w-full bg-[url(/petspa-family.webp)] bg-contain bg-center bg-no-repeat max-md:max-w-[440px]" />
        </div>
      </section>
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
