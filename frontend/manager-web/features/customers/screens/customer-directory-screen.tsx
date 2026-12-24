"use client";

import { useEffect, useMemo, useState } from "react";
import { ErrorAlert } from "@/components/feedback/error-alert";
import { ForbiddenState } from "@/components/feedback/forbidden-state";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Pager } from "@/components/ui/pager";
import { isForbiddenError } from "@/lib/api/errors";
import { CUSTOMER_DIRECTORY_PAGE_SIZE, useCustomerDirectory } from "@/lib/queries/customers";
import { CustomerDirectoryFilters } from "../components/customer-directory-filters";
import { CustomerDirectoryTable } from "../components/customer-directory-table";
import {
  clampDirectoryPage,
  DEFAULT_DIRECTORY_STATE,
  getSavedDirectoryState,
  hasActiveDirectoryFilters,
  saveDirectoryState,
  toDirectoryQueryParams,
  type AccountStatusFilter,
  type BookingLockFilter,
  type CustomerDirectoryState,
} from "../directory-state";

const SEARCH_DEBOUNCE_MS = 300;

export function CustomerDirectoryScreen() {
  const [state, setState] = useState<CustomerDirectoryState>(() => getSavedDirectoryState());
  const [debouncedSearch, setDebouncedSearch] = useState(state.search);

  useEffect(() => {
    saveDirectoryState(state);
  }, [state]);

  useEffect(() => {
    if (state.search === debouncedSearch) return;
    const timer = window.setTimeout(() => {
      setDebouncedSearch(state.search);
      setState((current) => (current.page === 1 ? current : { ...current, page: 1 }));
    }, SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [state.search, debouncedSearch]);

  const queryParams = useMemo(
    () => toDirectoryQueryParams({ ...state, search: debouncedSearch }, CUSTOMER_DIRECTORY_PAGE_SIZE),
    [state, debouncedSearch],
  );

  const directoryQuery = useCustomerDirectory(queryParams);
  const data = directoryQuery.data;

  // Nếu sau cập nhật trang hiện tại rỗng nhưng tổng vẫn > 0, lùi về trang hợp lệ cuối cùng.
  useEffect(() => {
    if (!data || data.items.length > 0 || data.total === 0 || state.page <= 1) return;
    const nextPage = clampDirectoryPage(state.page, data.total, CUSTOMER_DIRECTORY_PAGE_SIZE);
    if (nextPage === state.page) return;
    const timer = window.setTimeout(() => {
      setState((current) => ({ ...current, page: nextPage }));
    }, 0);
    return () => window.clearTimeout(timer);
  }, [data, state.page]);

  const hasFilters = hasActiveDirectoryFilters({ ...state, search: debouncedSearch });

  function handleSearchChange(value: string) {
    setState((current) => ({ ...current, search: value }));
  }

  function handleAccountStatusChange(value: AccountStatusFilter) {
    setState((current) => ({ ...current, accountStatus: value, page: 1 }));
  }

  function handleBookingLockChange(value: BookingLockFilter) {
    setState((current) => ({ ...current, bookingLock: value, page: 1 }));
  }

  function handleClearFilters() {
    setState({ ...DEFAULT_DIRECTORY_STATE });
    setDebouncedSearch("");
  }

  function handlePageChange(nextPage: number) {
    setState((current) => ({ ...current, page: nextPage }));
  }

  return (
    <div className="flex flex-col gap-5">
      <header>
        <h1>Khách hàng</h1>
        <p className="mt-1 text-muted">
          Tìm kiếm toàn bộ khách hàng, xem trạng thái tài khoản đăng nhập và quyền tự đặt lịch riêng biệt.
        </p>
      </header>

      <CustomerDirectoryFilters
        search={state.search}
        accountStatus={state.accountStatus}
        bookingLock={state.bookingLock}
        hasFilters={hasActiveDirectoryFilters(state)}
        onSearchChange={handleSearchChange}
        onAccountStatusChange={handleAccountStatusChange}
        onBookingLockChange={handleBookingLockChange}
        onClearFilters={handleClearFilters}
      />

      {directoryQuery.isPending ? (
        <Card>
          <div className="p-6">
            <p role="status" aria-busy="true" className="text-muted">
              Đang tải danh bạ khách hàng…
            </p>
          </div>
        </Card>
      ) : directoryQuery.isError ? (
        isForbiddenError(directoryQuery.error) ? (
          <ForbiddenState />
        ) : (
          <div className="flex flex-col items-start gap-3">
            <ErrorAlert error={directoryQuery.error} className="w-full" />
            <Button variant="secondary" onClick={() => void directoryQuery.refetch()}>
              Thử lại
            </Button>
          </div>
        )
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted">
            <p role="status" aria-live="polite">
              Tổng cộng <strong className="text-ink tabular-nums">{data?.total ?? 0}</strong> khách hàng
              {directoryQuery.isFetching ? " · Đang cập nhật…" : ""}
            </p>
          </div>

          <CustomerDirectoryTable
            customers={data?.items ?? []}
            hasFilters={hasFilters}
            onClearFilters={handleClearFilters}
          />

          <Pager
            page={data?.page ?? state.page}
            pageSize={data?.pageSize ?? CUSTOMER_DIRECTORY_PAGE_SIZE}
            total={data?.total ?? 0}
            onPageChange={handlePageChange}
            className="mt-1"
          />
        </>
      )}
    </div>
  );
}
