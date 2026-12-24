"use client";

import Link from "next/link";
import { Icon } from "@/components/icons";
import { useSession } from "@/lib/auth/session-context";
import { ROUTES } from "@/lib/routes";

export function HeaderAccount() {
  const { status, me, signOut } = useSession();
  const subtitle = me !== null ? "Quản lý" : status === "failed" ? "Chưa xác định được phiên" : "Đang tải…";

  return (
    <div className="ml-auto flex shrink-0 items-center gap-1">
      <Link href={ROUTES.profile} aria-label="Hồ sơ cá nhân" title="Hồ sơ cá nhân" className="flex h-11 items-center gap-2 rounded-full px-1.5 hover:bg-mist sm:pr-3">
        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-mist text-ink">
          <Icon name="user" />
        </span>
        <div className="max-w-32 text-[13px] leading-4 max-sm:sr-only min-[980px]:max-[1120px]:sr-only">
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
        className="grid size-11 cursor-pointer place-items-center rounded-full text-muted hover:bg-mist hover:text-ink disabled:cursor-not-allowed disabled:hover:bg-transparent"
      >
        <Icon name="logout" />
      </button>
    </div>
  );
}
