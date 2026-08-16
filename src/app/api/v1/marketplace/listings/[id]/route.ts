import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { getListingDetail } from "@/lib/services/internal-marketplace";

/** GET /api/v1/marketplace/listings/:id — Auth: Bearer <token>. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const listing = await getListingDetail(authResult.auth.supabase, id);
  if (!listing) return apiError("Listing not found", 404);
  return apiSuccess(listing);
}
