import { apiClient } from "@/lib/api/client";
import type { SizeGroup, Species, WorkShift } from "@/lib/api/types";
import { readAllPages } from "@/lib/pagination";

type Page<T> = { items: T[]; page: number; pageSize: number; total: number };
type ShiftTimes = Pick<WorkShift, "shiftStart" | "shiftEnd">;

export async function listWorkShifts(from: string, to: string, signal?: AbortSignal) {
  const { items } = await readAllPages(async (page) => {
    const { data } = await apiClient.get<Page<WorkShift>>("/work-shifts", {
      params: { from, to, page, pageSize: 100 }, signal,
    });
    return data;
  });
  return items;
}

export async function createWorkShift(staffId: string, times: ShiftTimes) {
  await apiClient.post("/work-shifts", { staffId, ...times });
}

export async function updateWorkShift(shiftId: string, times: ShiftTimes) {
  await apiClient.put(`/work-shifts/${encodeURIComponent(shiftId)}`, times);
}

export async function deleteWorkShift(shiftId: string) {
  await apiClient.delete(`/work-shifts/${encodeURIComponent(shiftId)}`);
}

export type NumericConfigKey =
  | "Booking.ChangeCancelDeadlineMinutes" | "Booking.HoldMinutes" | "Booking.BufferMinutes"
  | "Suggest.LookbackDays" | "Photo.ValidityDays" | "NoShow.LockThreshold" | "NoShow.WindowDays"
  | "CostConfirm.TimeoutMinutes" | "Hotel.LateGraceMinutes" | "Hotel.LateBlockMinutes";

type Settings = Record<NumericConfigKey, number> & { "Booking.SlotTimes": string[] };

export type SizeRule = {
  species: Species;
  criterion: "Weight" | "Height";
  smallUpper: number;
  mediumUpper: number | null;
};

export type WeightTolerance = {
  species: Species;
  fromGroup: SizeGroup;
  toGroup: SizeGroup;
  toleranceKg: number;
};

export type SystemConfig = {
  settings: Settings & { "Hotel.LateFeePerBlock": number };
  sizeRules: SizeRule[];
  weightTolerances: WeightTolerance[];
};

export type ConfigUpdate = {
  settings?: Partial<Settings>;
  sizeRules?: SizeRule[];
  weightTolerances?: WeightTolerance[];
};

export async function getSystemConfig(signal: AbortSignal) {
  const { data } = await apiClient.get<SystemConfig>("/config", { signal });
  if (!data?.settings || !Array.isArray(data.sizeRules) || !Array.isArray(data.weightTolerances)) {
    throw new Error("Invalid configuration response");
  }
  return data;
}

export async function updateSystemConfig(update: ConfigUpdate) {
  await apiClient.put("/config", update);
}
