"use client";

// MW-02 vùng 2 đến 5 – Tải dữ liệu tổng quan từ API thật qua lib/api/endpoints (UI-Screens.md).
// Mỗi vùng phản hồi riêng theo các truy vấn mà nó cần.
import { useQueries, useQuery } from "@tanstack/react-query";
import {
  buildLiveSnapshot,
  DASHBOARD_PAGE_SIZE,
  DASHBOARD_REFRESH_MS,
  keepHotelStoreDay,
  keepStoreDay,
  needsDetail,
} from "@/features/dashboard/live-snapshot";
import { petKeys } from "@/lib/queries/pets";
import { getPet } from "@/lib/api/endpoints/pets";
import { isTrackedSpa, type DashboardSnapshot } from "@/features/dashboard/overview";
import { isOutstanding, isUnpaidStay } from "@/features/payments/collection";
import { getAppointment, listAppointments } from "@/lib/api/endpoints/appointments";
import { listPayments } from "@/lib/api/endpoints/payments";
import { appointmentKeys } from "@/lib/queries/appointments";
import { useCages } from "@/lib/queries/cages";
import { paymentKeys, useConfirmedStayIds } from "@/lib/queries/payments";
import { useStaffList } from "@/lib/queries/staff";
import { readAllPages } from "@/lib/pagination";
import { getStoreDateKey } from "@/lib/time";

import { useConfig } from "@/lib/queries/config";
import { loadShifts } from "@/features/work-shifts/work-shifts";

const POLLING = { refetchInterval: DASHBOARD_REFRESH_MS, refetchIntervalInBackground: false } as const;
const UNPAID_DASHBOARD_PARAMS = { status: "Unpaid", page: 1, pageSize: DASHBOARD_PAGE_SIZE } as const;

async function fetchSpaToday() {
  const dateKey = getStoreDateKey(new Date());
  const page = await readAllPages((page) => listAppointments({ type: "Spa", date: dateKey, page, pageSize: DASHBOARD_PAGE_SIZE }));
  return { dateKey, total: page.total, items: keepStoreDay(page.items, dateKey) };
}

async function fetchHotelToday() {
  const dateKey = getStoreDateKey(new Date());
  const page = await readAllPages((page) => listAppointments({ type: "Hotel", date: dateKey, page, pageSize: DASHBOARD_PAGE_SIZE }));
  return { dateKey, items: keepHotelStoreDay(page.items, dateKey) };
}

type QueryState = {
  data: unknown;
  error: unknown;
  dataUpdatedAt: number;
  refetch: () => unknown;
};

export type DashboardIssues = Record<string, { error: unknown; retry: () => void } | undefined>;

export type DashboardSnapshotResult =
  | { status: "pending" }
  | { status: "error"; error: unknown; retry: () => void }
  | { status: "success"; snapshot: DashboardSnapshot; issues: DashboardIssues };

export function useDashboardSnapshot(): DashboardSnapshotResult {
  const spaToday = useQuery({
    queryKey: appointmentKeys.dashboardSpaToday,
    queryFn: fetchSpaToday,
    ...POLLING,
  });
  const hotelToday = useQuery({
    queryKey: appointmentKeys.dashboardHotelToday,
    queryFn: fetchHotelToday,
    ...POLLING,
  });
  const pendingSpa = useQuery({
    queryKey: appointmentKeys.dashboardPendingCount("Spa"),
    queryFn: () => listAppointments({ status: "Pending", type: "Spa", page: 1, pageSize: 1 }),
    ...POLLING,
  });
  const pendingHotel = useQuery({
    queryKey: appointmentKeys.dashboardPendingCount("Hotel"),
    queryFn: () => listAppointments({ status: "Pending", type: "Hotel", page: 1, pageSize: 1 }),
    ...POLLING,
  });
  const day = spaToday.data?.dateKey ?? getStoreDateKey(new Date());
  const config = useConfig(true, DASHBOARD_REFRESH_MS);
  const shifts = useQuery({
    queryKey: ["work-shifts", "day", day],
    queryFn: ({ signal }) => loadShifts(day, 1, signal),
    ...POLLING,
  });
  const staff = useStaffList(POLLING);
  const cages = useCages(POLLING);
  const unpaidPayments = useQuery({
    queryKey: paymentKeys.list(UNPAID_DASHBOARD_PARAMS),
    queryFn: () => listPayments(UNPAID_DASHBOARD_PARAMS),
    ...POLLING,
  });

  const detailItems = (spaToday.data?.items ?? []).filter(needsDetail);
  // Một thú cưng có thể có nhiều lịch hoặc được hai nhân viên cùng chăm sóc.
  const petIds = [...new Set((spaToday.data?.items ?? []).filter(isTrackedSpa).map((item) => item.petId))];
  const pets = useQueries({
    queries: petIds.map((id) => ({
      queryKey: petKeys.detail(id),
      queryFn: () => getPet(id),
      staleTime: 5 * 60_000,
    })),
  });
  const hasUnpaidStays = unpaidPayments.data?.items.some(isUnpaidStay) === true;
  const confirmedStays = useConfirmedStayIds(hasUnpaidStays);
  const details = useQueries({
    queries: detailItems.map((item) => ({
      queryKey: appointmentKeys.detail(item.appointmentId),
      queryFn: () => getAppointment(item.appointmentId),
      ...POLLING,
    })),
  });

  const required: QueryState[] = [spaToday, hotelToday, pendingSpa, pendingHotel, staff, cages, unpaidPayments, ...details];
  if (hasUnpaidStays) required.push(confirmedStays);

  const issues: DashboardIssues = {};
  function trackSection(name: string, queries: QueryState[]) {
    const missing = queries.filter((query) => query.data === undefined || query.error);
    if (!missing.length) return;
    issues[name] = { error: missing.find((query) => query.error)?.error, retry: () => {
      for (const query of missing) void query.refetch();
    } };
  }
  trackSection("pending", [pendingSpa, pendingHotel]);
  trackSection("spa", [spaToday]);
  trackSection("cages", [cages, hotelToday]);
  trackSection("occupied", [cages]);
  const paymentQueries = hasUnpaidStays ? [unpaidPayments, confirmedStays] : [unpaidPayments];
  trackSection("unpaid", paymentQueries);
  trackSection("attention", [spaToday, hotelToday, cages, ...paymentQueries, ...details]);
  trackSection("timeline", [spaToday, staff, config, shifts, ...details]);
  const allQueries = [...required, config, shifts];
  if (required.every((query) => query.data === undefined)) {
    const failed = required.find((query) => query.error);
    if (!failed) return { status: "pending" };
    return { status: "error", error: failed.error, retry: () => { for (const query of allQueries) void query.refetch(); } };
  }
  const updatedAt = Math.max(...allQueries.map((query) => query.dataUpdatedAt));
  const buffer = config.data?.settings["Booking.BufferMinutes"];
  return {
    status: "success",
    issues,
    snapshot: buildLiveSnapshot({
      now: new Date(updatedAt).toISOString(),
      staff: staff.data?.items ?? [],
      shifts: shifts.data ?? [],
      bufferMinutes: typeof buffer === "number" ? buffer : 0,
      pendingCounts: { spa: pendingSpa.data?.total ?? 0, hotel: pendingHotel.data?.total ?? 0 },
      speciesByPet: new Map(pets.flatMap(({ data }) => data ? [[data.petId, data.species] as const] : [])),
      spaItems: spaToday.data?.items ?? [],
      spaTodayTotal: spaToday.data?.total,
      spaDateKey: spaToday.data?.dateKey,
      details: details.flatMap((query) => query.data ? [query.data] : []),
      hotelAppointments: hotelToday.data?.items ?? [],
      cages: cages.data?.items ?? [],
      unpaidPayments: unpaidPayments.data?.items.filter((item) => isOutstanding(item, confirmedStays.data)) ?? [],
      unpaidSampleSize: unpaidPayments.data && unpaidPayments.data.total > unpaidPayments.data.items.length ? unpaidPayments.data.items.length : undefined,
    }),
  };
}
