import { skipToken, useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { getSpaSlots, type GetSpaSlotsParams } from "@/lib/api/endpoints/appointments";
import type { SpaSlots } from "@/lib/api/types";
import { buildStoreDateTime, getStoreDateKey } from "@/lib/time";

export const spaSlotKeys = {
  all: ["spa-slots"] as const,
  list: (params: GetSpaSlotsParams | null) => ["spa-slots", params] as const,
};

function slotStart(date: string, time: string) {
  return Date.parse(buildStoreDateTime(date, time));
}

export function isBookableSpaSlot(data: SpaSlots | undefined, date: string, time: string, now = Date.now()) {
  return slotStart(date, time) > now && data?.slots.some((slot) => slot.time === time && slot.status === "Available") === true;
}

export function markPastSpaSlots(data: SpaSlots, date: string, now: number): SpaSlots {
  return {
    ...data,
    slots: data.slots.map((slot) => {
      const start = slotStart(date, slot.time);
      return start <= now ? { ...slot, status: "Past" } : slot;
    }),
  };
}

// params là null khi chưa đủ dữ liệu để hỏi mốc giờ: không gọi API.
export function useSpaSlots(params: GetSpaSlotsParams | null) {
  const date = params?.date;
  const [now, setNow] = useState(Date.now);
  const query = useQuery({
    queryKey: spaSlotKeys.list(params),
    queryFn: params === null ? skipToken : () => getSpaSlots(params),
    refetchInterval: () => params?.date === getStoreDateKey(new Date()) ? 30_000 : false,
  });
  const slots = query.data;
  useEffect(() => {
    if (!date || !slots) return;
    const refreshClock = () => setNow(Date.now());
    const future = slots.slots.map((slot) => slotStart(date, slot.time)).filter((start) => start > now);
    const delay = Math.min(30_000, Math.max(0, Math.min(...future) - Date.now()));
    const timer = future.length ? window.setTimeout(refreshClock, delay) : undefined;
    window.addEventListener("focus", refreshClock);
    document.addEventListener("visibilitychange", refreshClock);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("focus", refreshClock);
      document.removeEventListener("visibilitychange", refreshClock);
    };
  }, [date, slots, now]);
  return { ...query, data: date && slots ? markPastSpaSlots(slots, date, now) : undefined };
}
