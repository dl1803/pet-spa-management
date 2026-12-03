import { skipToken, useQuery } from "@tanstack/react-query";
import { getSpaSlots, type GetSpaSlotsParams } from "@/lib/api/endpoints/appointments";
import type { SpaSlots } from "@/lib/api/types";
import { buildStoreDateTime, getStoreDateKey } from "@/lib/time";

export const spaSlotKeys = {
  all: ["spa-slots"] as const,
  list: (params: GetSpaSlotsParams | null) => ["spa-slots", params] as const,
};

export function isFutureSpaSlot(date: string, time: string, now = Date.now()) {
  return Date.parse(buildStoreDateTime(date, time)) > now;
}

export function markPastSpaSlots(data: SpaSlots, date: string, now: number): SpaSlots {
  return {
    ...data,
    slots: data.slots.map((slot) => isFutureSpaSlot(date, slot.time, now) ? slot : { ...slot, status: "Past" }),
  };
}

// params là null khi chưa đủ dữ liệu để hỏi mốc giờ: không gọi API.
export function useSpaSlots(params: GetSpaSlotsParams | null) {
  return useQuery({
    queryKey: spaSlotKeys.list(params),
    queryFn: params === null ? skipToken : async () => {
      const data = await getSpaSlots(params);
      return markPastSpaSlots(data, params.date, Date.now());
    },
    refetchInterval: () => params?.date === getStoreDateKey(new Date()) ? 30_000 : false,
  });
}
