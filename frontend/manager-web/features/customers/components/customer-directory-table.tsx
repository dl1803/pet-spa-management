import Link from "next/link";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import type { CustomerDetail } from "@/lib/api/types";
import { formatPhone } from "@/lib/format";
import { ROUTES } from "@/lib/routes";
import { CustomerAccountStatusTag, CustomerBookingLockTag } from "./customer-status-tags";

type CustomerDirectoryTableProps = {
  customers: CustomerDetail[];
  hasFilters: boolean;
  onClearFilters: () => void;
};

const headerClass = "px-4 py-3 text-xs font-semibold text-muted";

export function CustomerDirectoryTable({ customers, hasFilters, onClearFilters }: CustomerDirectoryTableProps) {
  if (customers.length === 0) {
    return (
      <Card>
        <EmptyState
          icon="users"
          title={hasFilters ? "Không tìm thấy khách hàng phù hợp" : "Chưa có khách hàng nào"}
          description={
            hasFilters
              ? "Hãy thử từ khóa khác hoặc xóa bộ lọc để xem toàn bộ danh bạ."
              : "Hồ sơ khách đăng ký hoặc khách vãng lai tạo tại quầy sẽ xuất hiện ở đây."
          }
          action={
            hasFilters ? (
              <Button variant="secondary" onClick={onClearFilters}>
                Xóa bộ lọc
              </Button>
            ) : undefined
          }
        />
      </Card>
    );
  }

  return (
    <>
      <div className="hidden md:block">
        <Card>
          <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] border-collapse">
            <caption className="sr-only">Danh bạ khách hàng</caption>
            <thead className="text-left bg-oat">
              <tr>
                <th scope="col" className={headerClass}>Khách hàng</th>
                <th scope="col" className={headerClass}>Số điện thoại</th>
                <th scope="col" className={headerClass}>Email</th>
                <th scope="col" className={headerClass}>Tài khoản</th>
                <th scope="col" className={headerClass}>Tự đặt lịch</th>
                <th scope="col" className={`${headerClass} text-center`}>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {customers.map((customer) => (
                <tr key={customer.customerId} className="border-t border-line-soft align-middle">
                  <td className="px-4 py-3.5">
                    <div className="flex items-center gap-3">
                      <Avatar name={customer.fullName} tone={customer.accountStatus === "WalkIn" ? "apricot" : "teal"} />
                      <span className="font-semibold">{customer.fullName}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3.5 tabular-nums">{formatPhone(customer.phone)}</td>
                  <td className="px-4 py-3.5">
                    {customer.email ? customer.email : <span className="text-muted">Chưa cung cấp</span>}
                  </td>
                  <td className="px-4 py-3.5">
                    <CustomerAccountStatusTag status={customer.accountStatus} />
                  </td>
                  <td className="px-4 py-3.5">
                    <CustomerBookingLockTag
                      accountStatus={customer.accountStatus}
                      isBookingLocked={customer.isBookingLocked}
                    />
                  </td>
                  <td className="px-4 py-3.5 text-center">
                    <Link
                      href={ROUTES.customerDetail(customer.customerId)}
                      className="inline-flex min-h-9 items-center justify-center rounded-full border border-control bg-white px-3 text-[13px] font-medium text-ink transition-colors hover:bg-mist"
                    >
                      Xem chi tiết
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        </Card>
      </div>

      <div className="grid gap-3 md:hidden">
        {customers.map((customer) => (
          <Card key={customer.customerId}>
            <div className="p-4">
              <div className="flex items-center gap-3">
                <Avatar name={customer.fullName} tone={customer.accountStatus === "WalkIn" ? "apricot" : "teal"} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{customer.fullName}</p>
                  <p className="text-sm text-muted tabular-nums">{formatPhone(customer.phone)}</p>
                </div>
              </div>

              <p className="mt-2.5 text-sm text-muted break-all">
                Email: {customer.email ? <span className="text-ink">{customer.email}</span> : "Chưa cung cấp"}
              </p>

              <div className="mt-3 flex flex-wrap gap-2">
                <CustomerAccountStatusTag status={customer.accountStatus} />
                <CustomerBookingLockTag
                  accountStatus={customer.accountStatus}
                  isBookingLocked={customer.isBookingLocked}
                />
              </div>

              <Link
                href={ROUTES.customerDetail(customer.customerId)}
                className="mt-3 flex min-h-11 w-full items-center justify-center rounded-full border border-control bg-white px-4 text-sm font-medium text-ink transition-colors hover:bg-mist"
              >
                Xem chi tiết
              </Link>
            </div>
          </Card>
        ))}
      </div>
    </>
  );
}
