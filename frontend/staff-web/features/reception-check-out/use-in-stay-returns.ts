"use client";

import { useQueries } from "@tanstack/react-query";
import { findCheckOutCage, isReturningOn, selectTodayReturns, type ReturnListItem } from "@/features/reception-check-out/check-out";
import { getPet } from "@/lib/api/endpoints/pets";
import { useInStayAppointments } from "@/lib/queries/appointments";
import { useCages } from "@/lib/queries/cages";
import { petKeys } from "@/lib/queries/pets";

// Lịch trả hôm nay: lịch Đang lưu trú (GET /appointments?type=Hotel&status=InStay), loài từ GET /pets/{id}, mã chuồng từ GET /cages.
// items là null khi chưa đủ dữ liệu hoặc có lỗi; chuồng chỉ để hiển thị nên lỗi tải chuồng không chặn danh sách.
export function useInStayReturns(todayKey: string) {
  const listQuery = useInStayAppointments();
  const cagesQuery = useCages();
  const appointments = (listQuery.data?.items ?? []).filter((appointment) => isReturningOn(appointment, todayKey));
  const petIds = [...new Set(appointments.map((appointment) => appointment.petId))];
  const petQueries = useQueries({
    queries: petIds.map((petId) => ({ queryKey: petKeys.detail(petId), queryFn: () => getPet(petId) })),
  });

  const failedPetQuery = petQueries.find((query) => query.data === undefined && query.isError);
  const error = listQuery.data === undefined && listQuery.isError ? listQuery.error : (failedPetQuery?.error ?? null);
  const isReady = listQuery.data !== undefined && petQueries.every((query) => query.data !== undefined);

  let items: ReturnListItem[] | null = null;
  if (isReady) {
    const pets = new Map(petQueries.flatMap((query) => (query.data ? [[query.data.petId, query.data] as const] : [])));
    items = selectTodayReturns(
      appointments.flatMap((appointment) => {
        const pet = pets.get(appointment.petId);
        return pet ? [{ appointment, pet, cage: findCheckOutCage(cagesQuery.data?.items, appointment.cageId) }] : [];
      }),
      todayKey,
    );
  }

  return {
    items,
    error,
    retry: () => {
      if (listQuery.isError) void listQuery.refetch();
      for (const query of petQueries) {
        if (query.isError) void query.refetch();
      }
    },
  };
}
