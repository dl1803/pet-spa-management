import { Button } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import type { AccountStatusFilter, BookingLockFilter } from "../directory-state";

type CustomerDirectoryFiltersProps = {
  search: string;
  accountStatus: AccountStatusFilter;
  bookingLock: BookingLockFilter;
  hasFilters: boolean;
  onSearchChange: (value: string) => void;
  onAccountStatusChange: (value: AccountStatusFilter) => void;
  onBookingLockChange: (value: BookingLockFilter) => void;
  onClearFilters: () => void;
};

export function CustomerDirectoryFilters({
  search,
  accountStatus,
  bookingLock,
  hasFilters,
  onSearchChange,
  onAccountStatusChange,
  onBookingLockChange,
  onClearFilters,
}: CustomerDirectoryFiltersProps) {
  return (
    <Card>
      <CardBody>
        <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_220px_220px_auto] md:items-end">
          <div className="flex min-w-0 flex-col gap-1.5">
            <label htmlFor="customer-directory-search" className="text-[13px] font-semibold">
              Tìm theo tên hoặc số điện thoại
            </label>
            <Input
              id="customer-directory-search"
              type="search"
              prefixIcon="search"
              maxLength={150}
              placeholder="Nhập tên khách hoặc một phần số điện thoại"
              value={search}
              onChange={(event) => onSearchChange(event.target.value)}
            />
          </div>

          <div className="flex min-w-0 flex-col gap-1.5">
            <label htmlFor="customer-account-status-filter" className="text-[13px] font-semibold">
              Tài khoản đăng nhập
            </label>
            <Select
              id="customer-account-status-filter"
              value={accountStatus}
              onChange={(event) => onAccountStatusChange(event.target.value as AccountStatusFilter)}
            >
              <option value="all">Tất cả</option>
              <option value="WalkIn">Vãng lai</option>
              <option value="Active">Hoạt động</option>
              <option value="Disabled">Đã khóa đăng nhập</option>
            </Select>
          </div>

          <div className="flex min-w-0 flex-col gap-1.5">
            <label htmlFor="customer-booking-lock-filter" className="text-[13px] font-semibold">
              Quyền tự đặt lịch
            </label>
            <Select
              id="customer-booking-lock-filter"
              value={bookingLock}
              onChange={(event) => onBookingLockChange(event.target.value as BookingLockFilter)}
            >
              <option value="all">Tất cả</option>
              <option value="unlocked">Không bị khóa</option>
              <option value="locked">Khóa tự đặt lịch</option>
            </Select>
          </div>

          <Button
            type="button"
            variant="secondary"
            disabled={!hasFilters}
            onClick={onClearFilters}
          >
            Xóa lọc
          </Button>
        </div>
      </CardBody>
    </Card>
  );
}
