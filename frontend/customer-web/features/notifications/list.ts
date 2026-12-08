import type { Notification, NotificationPage } from "@/lib/api/types";

export type NotificationTab = "all" | "unread";

export const NOTIFICATION_TABS: { value: NotificationTab; label: string }[] = [
  { value: "all", label: "Tất cả" },
  { value: "unread", label: "Chưa đọc" },
];

export const NOTIFICATIONS_PAGE_SIZE = 20;

export function parseNotificationTab(value: string | null): NotificationTab {
  return NOTIFICATION_TABS.find((tab) => tab.value === value)?.value ?? "all";
}

export function filterNotifications(items: Notification[], tab: NotificationTab): Notification[] {
  return tab === "unread" ? items.filter((item) => !item.isRead) : items;
}

// Gộp các trang đã tải thành một danh sách. Gộp theo notificationId vì thông báo mới đến giữa hai lần tải có thể làm một dòng nằm ở hai trang liên tiếp.
export function mergeNotificationPages(pages: NotificationPage[]): Notification[] {
  const byId = new Map<string, Notification>();
  for (const page of pages) {
    for (const item of page.items) {
      byId.set(item.notificationId, item);
    }
  }
  return [...byId.values()];
}
