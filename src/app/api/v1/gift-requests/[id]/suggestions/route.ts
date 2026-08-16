import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { getGiftSuggestions } from "@/lib/services/gift-concierge";

/**
 * GET /api/v1/gift-requests/:id/suggestions
 * Auth: Bearer <token> — RLS restricts to the request's own owner.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const { data: gift } = await authResult.auth.supabase.from("gift_requests").select("*").eq("id", id).single();
  if (!gift) return apiError("Gift request not found", 404);

  const { data: profile } = await authResult.auth.supabase
    .from("profiles")
    .select("country, state_province")
    .eq("id", authResult.auth.userId)
    .single();

  if (!profile?.country) return apiError("Add a destination country to your profile first", 400);

  const result = await getGiftSuggestions(authResult.auth.supabase, gift, profile.country, profile.state_province || undefined);
  return apiSuccess(result);
}
