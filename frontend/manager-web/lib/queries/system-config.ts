import { useQuery } from "@tanstack/react-query";
import { getSystemConfig } from "@/lib/api/endpoints/management-settings";

export const SYSTEM_CONFIG_KEY = ["system-config"] as const;

export function useSystemConfig(enabled = true) {
  return useQuery({ queryKey: SYSTEM_CONFIG_KEY, queryFn: ({ signal }) => getSystemConfig(signal), enabled });
}
