import type { ReactNode } from "react";
import { PawLogo } from "@/components/icons";

type AuthLayoutProps = {
  heading: string;
  description: string;
  children: ReactNode;
};

// Bố cục màn đăng nhập không có khung (UI-Screens 2.1, Design-System 3): khối giới thiệu nền Lagoon 800 bên trái,
// form bên phải; dưới 980px chỉ còn form.
export function AuthLayout({ heading, description, children }: AuthLayoutProps) {
  return (
    <main className="grid min-h-screen grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] max-[980px]:grid-cols-1">
      <div className="relative flex flex-col overflow-hidden bg-lagoon-800 px-14 py-12 text-white max-[980px]:hidden">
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
        <p className="mt-auto max-w-[24ch] text-balance text-[28px] font-semibold leading-tight">{heading}</p>
        <p className="mb-auto mt-3 max-w-[44ch] text-sm leading-relaxed text-on-dark-muted">{description}</p>
      </div>
      <div className="flex items-center justify-center bg-white px-8 py-12 max-[640px]:px-5">
        <div className="w-full max-w-[400px]">{children}</div>
      </div>
    </main>
  );
}
