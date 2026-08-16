import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiSuccess } from "@/lib/api/response";
import { getTrendingProducts } from "@/lib/services/trending";

/**
 * GET /api/v1/trending?days=30&limit=10
 * Auth: Bearer <token>
 * Module 29 — "Trending in Japan," computed from real internal
 * activity (which catalog products appear most often across packages
 * received recently), not a fabricated trend feed. See
 * src/lib/services/trending.ts.
 */
export async function GET(request: NextRequest) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const { searchParams } = new URL(request.url);
  const days = Number(searchParams.get("days")) || 30;
  const limit = Number(searchParams.get("limit")) || 10;

  const data = await getTrendingProducts(authResult.auth.supabase, days, limit);
  return apiSuccess(data);
}
