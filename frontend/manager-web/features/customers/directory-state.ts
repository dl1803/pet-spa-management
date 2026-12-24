import type { CustomerDirectoryParams } from "@/lib/api/endpoints/customers";
import type { CustomerAccountStatus } from "@/lib/api/types";

export type AccountStatusFilter = "all" | CustomerAccountStatus;
export type BookingLockFilter = "all" | "locked" | "unlocked";

export type CustomerDirectoryState = {
  search: string;
  accountStatus: AccountStatusFilter;
  bookingLock: BookingLockFilter;
  page: number;
};

export const DEFAULT_DIRECTORY_STATE: CustomerDirectoryState = {
  search: "",
  accountStatus: "all",
  bookingLock: "all",
  page: 1,
};

// Giữ trạng thái tìm/lọc trong bộ nhớ JS khi quay lại từ trang chi tiết; không đưa số điện thoại lên URL.
let savedDirectoryState: CustomerDirectoryState = { ...DEFAULT_DIRECTORY_STATE };

export function getSavedDirectoryState(): CustomerDirectoryState {
  return { ...savedDirectoryState };
}

export function saveDirectoryState(state: CustomerDirectoryState) {
  savedDirectoryState = { ...state };
}

export function resetSavedDirectoryState() {
  savedDirectoryState = { ...DEFAULT_DIRECTORY_STATE };
}

export function hasActiveDirectoryFilters(state: Pick<CustomerDirectoryState, "search" | "accountStatus" | "bookingLock">) {
  return state.search.trim() !== "" || state.accountStatus !== "all" || state.bookingLock !== "all";
}

export function toDirectoryQueryParams(
  state: CustomerDirectoryState,
  pageSize: number,
): CustomerDirectoryParams {
  const trimmed = state.search.trim().slice(0, 150);
  return {
    ...(trimmed ? { search: trimmed } : {}),
    ...(state.accountStatus !== "all" ? { accountStatus: state.accountStatus } : {}),
    ...(state.bookingLock === "locked"
      ? { isBookingLocked: true }
      : state.bookingLock === "unlocked"
        ? { isBookingLocked: false }
        : {}),
    page: state.page,
    pageSize,
  };
}

export function clampDirectoryPage(page: number, total: number, pageSize: number): number {
  const maxPage = Math.max(1, Math.ceil(total / pageSize));
  if (page < 1) return 1;
  return page > maxPage ? maxPage : page;
}
