"use client";

import { Icon } from "@/components/icons";
import { useSession } from "@/lib/auth/session-context";

// Khối tài khoản cuối thanh bên (UI-Screens 2.1 D): QL không có họ tên trong API nên hiện userName (G-11).
// Nút Đăng xuất chỉ bấm được khi đã có phiên.
export function SidebarAccount() {
  const { status, me, signOut } = useSession();
  const subtitle = me !== null ? "Quản lý" : status === "failed" ? "Chưa xác định được phiên" : "Đang tải…";

  return (
    <div className="flex shrink-0 items-center gap-2.5 border-t border-white/10 p-3 max-[980px]:border-l max-[980px]:border-t-0 max-[980px]:p-2">
      <div className="flex min-w-0 flex-1 items-center gap-2.5 p-1.5 max-[980px]:hidden">
        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-white text-lagoon-800">
          <Icon name="user" />
        </span>
        <div className="min-w-0 leading-[18px]">
          <span className="block truncate font-bold">{me?.userName ?? "Tài khoản quản lý"}</span>
          <span className="block text-xs text-on-dark-muted">{subtitle}</span>
        </div>
      </div>
      <button
        type="button"
        disabled={me === null}
        onClick={() => void signOut()}
        aria-label="Đăng xuất"
        title="Đăng xuất"
        className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-control text-on-dark hover:bg-white/[.07] hover:text-white focus-visible:outline-apricot focus-visible:outline-offset-0 disabled:cursor-not-allowed disabled:text-on-dark-muted disabled:hover:bg-transparent max-[980px]:size-11"
      >
        <Icon name="logout" />
      </button>
    </div>
  );
}
