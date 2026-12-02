import { ServiceCatalogSection } from "@/features/home/components/service-catalog-section";

export function HomeScreen() {
  return (
    <>
      <div className="relative isolate mb-8 overflow-hidden rounded-panel border border-hero-line bg-hero px-5 py-8 min-[781px]:min-h-60 min-[781px]:px-10 min-[781px]:py-12">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 -z-10 hidden w-[46%] bg-[url(/petspa-portrait.webp)] bg-cover bg-top [mask-image:linear-gradient(90deg,transparent,black_28%)] min-[781px]:block"
        />
        <h1 className="font-display text-[clamp(32px,4vw,47px)] leading-[1.14] font-semibold">Trang chủ</h1>
        <p className="mt-3 max-w-[39ch] text-[15px] leading-relaxed text-muted">Dịch vụ spa, giá và thời lượng theo loài và nhóm kích cỡ.</p>
      </div>
      <ServiceCatalogSection />
    </>
  );
}
