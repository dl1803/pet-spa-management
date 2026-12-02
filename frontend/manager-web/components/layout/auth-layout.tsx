import type { ReactNode } from "react";
import { PetAvatar } from "@/components/domain/pet-avatar";
import { PawLogo } from "@/components/icons";
import type { Species } from "@/lib/api/types";

type AuthLayoutProps = {
  heading: string;
  description: string;
  species: Species[];
  children: ReactNode;
};

// Bố cục màn đăng nhập không có khung (UI-Screens 2.1, Design-System 3): khối giới thiệu nền Lagoon 800 bên trái,
// form bên phải; dưới 980px chỉ còn form.
export function AuthLayout({ heading, description, species, children }: AuthLayoutProps) {
  return (
    <main className="grid min-h-screen grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] max-[980px]:grid-cols-1">
      <div className="relative flex flex-col overflow-hidden bg-lagoon-800 px-14 py-12 text-white max-[980px]:hidden">
        <span aria-hidden="true" className="pointer-events-none absolute top-[18%] right-0 h-[36%] w-[48%] rounded-l-panel border-y border-l border-on-dark/20" />
        <div className="relative flex items-center gap-2.5 whitespace-nowrap text-base font-bold">
          <span className="grid size-[34px] shrink-0 place-items-center rounded-control bg-white">
            <PawLogo className="size-5 fill-lagoon-800" />
          </span>
          <span>
            Spa thú cưng
            {/* Chữ phụ trên nền tối: giá trị UI demo (.auth-art .brand small). */}
            <small className="block text-[11px] font-medium leading-[14px] text-on-dark-muted">Web quản lý</small>
          </span>
        </div>
        {/* Dùng <p>: tiêu đề trang duy nhất (h1) nằm trong form ở cột bên phải. */}
        <p className="relative mt-auto max-w-[16ch] text-balance font-display text-[clamp(32px,3.2vw,47px)] leading-[1.14] font-semibold tracking-[-0.045em]">{heading}</p>
        <p className="relative mt-4 max-w-[44ch] text-[15px] leading-relaxed text-on-dark">{description}</p>
        <div className="relative mt-8 flex gap-3">
          {species.map((item) => (
            <span key={item} className="rounded-panel border border-ink/10">
              <PetAvatar species={item} size="lg" />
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
