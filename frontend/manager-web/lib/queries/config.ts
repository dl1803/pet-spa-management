import { useQuery } from "@tanstack/react-query";
import { getConfig } from "@/features/config/config";

export const configKey = ["config"] as const;
export function useConfig(enabled = true, refetchInterval?: number) {
  return useQuery({ queryKey: configKey, queryFn: getConfig, enabled, refetchInterval, refetchIntervalInBackground: false });
}

export function useSlotTimes(enabled = true) {
  const config = useConfig(enabled);
  const slots = config.data?.settings["Booking.SlotTimes"];
  return { config, slots: Array.isArray(slots) ? slots : [] };
}
