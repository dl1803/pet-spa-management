import type { NextRequest } from "next/server";
import { handleClearSession } from "@/lib/auth/session-server";

export async function POST(request: NextRequest) {
  return handleClearSession(request);
}
