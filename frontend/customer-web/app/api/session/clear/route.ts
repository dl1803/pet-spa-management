import type { NextRequest } from "next/server";
import {
  clearRefreshCookie,
  ENVELOPES,
  envelopeResponse,
  isSameOrigin,
  noContentResponse,
} from "@/lib/auth/session-server";

// Chỉ xóa cookie cục bộ sau khi BE đã thu hồi phiên (ví dụ sau khi đổi mật khẩu thành công).
// Tuyệt đối không gọi /auth/refresh hay /auth/logout lên BE.
export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return envelopeResponse(ENVELOPES.forbidden);

  const response = noContentResponse();
  clearRefreshCookie(response, request);
  return response;
}
