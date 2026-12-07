import { listAppointments } from "@/lib/api/endpoints/appointments";

const RECENT_LIMIT = 5;

// Lễ tân nhận lịch theo ngày tạo tăng dần. Trang cuối và trang liền trước đủ để lấy năm lịch mới nhất mỗi bé.
async function latestForPet(petId: string) {
  const fetchPage = (page: number) => listAppointments({ petId, page, pageSize: RECENT_LIMIT });
  const first = await fetchPage(1);
  const pages = Math.ceil(first.total / RECENT_LIMIT);
  if (pages <= 1) return first.items;
  const last = await fetchPage(pages);
  if (last.items.length === RECENT_LIMIT) return last.items;
  const previous = pages === 2 ? first : await fetchPage(pages - 1);
  return [...previous.items, ...last.items];
}

export async function loadRecentAppointments(customerId: string, petIds: string[]) {
  const groups = await Promise.all(petIds.map(latestForPet));
  const byId = new Map(groups.flat().filter((item) => item.customerId === customerId).map((item) => [item.appointmentId, item]));
  return [...byId.values()].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt) ||
    b.appointmentId.localeCompare(a.appointmentId)).slice(0, RECENT_LIMIT);
}
