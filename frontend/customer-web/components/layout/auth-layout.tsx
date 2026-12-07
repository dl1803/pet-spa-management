import type { ReactNode } from "react";
import { PetGlyph } from "@/components/domain/pet-avatar";
import { PawLogo } from "@/components/icons";
import type { Species } from "@/lib/api/types";

type AuthLayoutProps = {
  heading: string;
  description: string;
  species: Species[];
  children: ReactNode;
};


export function AuthLayout({ heading, description, species, children }: AuthLayoutProps) {
  return (
    <main className="grid min-h-screen flex-1 grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] max-[980px]:grid-cols-1">
      <div className="relative flex flex-col overflow-hidden bg-oat px-[clamp(32px,4vw,64px)] py-12 text-ink max-[980px]:hidden">
        <span aria-hidden="true" className="pointer-events-none absolute top-[14%] right-[9%] h-[min(36%,330px)] w-[51%] rounded-panel bg-hero bg-[url(/petspa-portrait.webp)] bg-cover bg-[center_38%] max-[1100px]:right-[7%]" />
        <div className="relative flex items-center gap-2.5 whitespace-nowrap text-base font-bold">
          <span className="grid size-[34px] shrink-0 place-items-center rounded-control bg-lagoon">
            <PawLogo className="size-5 fill-white" />
          </span>
          <span>
            Spa thú cưng
            <small className="block text-[11px] font-medium leading-[14px] text-muted">
              Chăm sóc và lưu trú cho chó, mèo, thỏ, chuột lang
            </small>
          </span>
        </div>
        <h2 className="relative mt-auto max-w-[16ch] text-balance font-display text-[clamp(32px,3.2vw,47px)] leading-[1.14] font-bold tracking-[-0.045em]">
          {heading}
        </h2>
        <p className="relative mt-4 max-w-[44ch] text-[15px] leading-relaxed text-muted">{description}</p>
        <div aria-hidden="true" className="relative mt-8 flex gap-3 text-lagoon">
          {species.map((item) => (
            <span key={item} className="grid size-[72px] place-items-center">
              <PetGlyph species={item} className="size-12" />
            </span>
          ))}
        </div>
      </div>
      <div className="flex items-center justify-center bg-white px-8 py-12 max-[640px]:px-5">
        <div className="w-full max-w-[400px]">{children}</div>
      </div>
    </main>
  );
}

