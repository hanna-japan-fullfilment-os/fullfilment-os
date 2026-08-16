import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { cancelListing } from "@/lib/services/internal-marketplace";

/** POST /api/v1/marketplace/listings/:id/cancel — Auth: Bearer <token> — RLS restricts to the listing's own seller. */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const { error } = await cancelListing(authResult.auth.supabase, id);
  if (error) return apiError(error, 400);
  return apiSuccess({ cancelled: true });
}
