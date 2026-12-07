import { useQuery } from "@tanstack/react-query";
import { getSystemConfig } from "@/lib/api/endpoints/management-settings";

export const configKey = ["config"] as const;
export function useConfig(enabled = true, refetchInterval?: number) {
  return useQuery({ queryKey: configKey, queryFn: ({ signal }) => getSystemConfig(signal), enabled, refetchInterval, refetchIntervalInBackground: false });
}

export function useSlotTimes(enabled = true) {
  const config = useConfig(enabled);
  const slots = config.data?.settings["Booking.SlotTimes"];
  return { config, slots: Array.isArray(slots) ? slots : [] };
}
