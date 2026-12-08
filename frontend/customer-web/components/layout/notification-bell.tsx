"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { Icon } from "@/components/icons";
import { useMe } from "@/lib/queries/me";
import { useUnreadNotificationCount } from "@/lib/queries/notifications";
import { ROUTES } from "@/lib/routes";

const subscribeToHydration = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;

export function NotificationBell({ active }: { active: boolean }) {
  // Query cache có thể đã được màn thông báo cập nhật trước khi vùng header hydrate.
  const isHydrated = useSyncExternalStore(subscribeToHydration, clientSnapshot, serverSnapshot);
  const { data: me } = useMe();
  const { data: unreadCount = 0 } = useUnreadNotificationCount({ enabled: isHydrated && me !== undefined });
  const unread = isHydrated ? unreadCount : 0;

  return (
    <Link
      href={ROUTES.notifications}
      aria-label={unread > 0 ? `Thông báo, ${unread} chưa đọc` : "Thông báo"}
      title="Thông báo"
      aria-current={active ? "page" : undefined}
      className={`relative grid size-10 place-items-center rounded-control text-ink hover:bg-oat ${
        active ? "bg-lagoon-50 text-lagoon-700 hover:bg-lagoon-50" : ""
      }`}
    >
      <Icon name="bell" className="size-[22px]" />
      {unread > 0 && (
        <span
          aria-hidden="true"
          className="absolute right-[3px] top-1 h-[18px] min-w-[18px] rounded-full border-2 border-mist bg-danger px-[5px] text-center text-[11px] font-bold leading-[14px] text-white"
        >
          {unread > 99 ? "99+" : unread}
        </span>
      )}
    </Link>
  );
}

