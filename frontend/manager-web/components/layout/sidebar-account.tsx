"use client";

import Link from "next/link";
import { Icon } from "@/components/icons";
import { useSession } from "@/lib/auth/session-context";
import { ROUTES } from "@/lib/routes";

// Khối tài khoản cuối thanh bên (UI-Screens 2.1 D): QL không có họ tên trong API nên hiện userName (G-11).
// Nút Đăng xuất chỉ bấm được khi đã có phiên.
export function SidebarAccount() {
  const { status, me, signOut } = useSession();
  const subtitle = me !== null ? "Quản lý" : status === "failed" ? "Chưa xác định được phiên" : "Đang tải…";

  return (
    <div className="flex shrink-0 items-center gap-2.5 border-t border-line-soft p-3 max-[980px]:border-l max-[980px]:border-t-0 max-[980px]:p-2">
      <Link href={ROUTES.profile} aria-label="Hồ sơ cá nhân" title="Hồ sơ cá nhân" className="flex min-w-0 flex-1 items-center gap-2.5 rounded-control p-1.5 hover:bg-mist max-[980px]:size-11 max-[980px]:justify-center">
        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-mist text-ink">
          <Icon name="user" />
        </span>
        <div className="min-w-0 leading-[18px] max-[980px]:sr-only">
          <span className="block truncate font-semibold">{me?.userName ?? "Tài khoản quản lý"}</span>
          <span className="block text-xs text-muted">{subtitle}</span>
        </div>
      </Link>
      <button
        type="button"
        disabled={me === null}
        onClick={() => void signOut()}
        aria-label="Đăng xuất"
        title="Đăng xuất"
        className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-control text-muted hover:bg-mist hover:text-ink focus-visible:outline-offset-0 disabled:cursor-not-allowed disabled:text-muted disabled:hover:bg-transparent max-[980px]:size-11"
      >
        <Icon name="logout" />
      </button>
    </div>
  );
}
