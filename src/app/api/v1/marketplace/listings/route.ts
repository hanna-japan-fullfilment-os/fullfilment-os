import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { listActiveListings, createListing } from "@/lib/services/internal-marketplace";

/** GET /api/v1/marketplace/listings — Auth: Bearer <token>. Module 63 — Section 44. Every active listing. */
export async function GET(request: NextRequest) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const listings = await listActiveListings(authResult.auth.supabase);
  return apiSuccess(listings);
}

/**
 * POST /api/v1/marketplace/listings
 * Auth: Bearer <token>
 * Body: { packageId, priceBrl, description?, dispositionRequestId? }
 */
export async function POST(request: NextRequest) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const body = await request.json();
  if (!body.packageId || !body.priceBrl) return apiError("packageId and priceBrl are required", 400, "invalid_request");

  const { data, error } = await createListing(authResult.auth.supabase, authResult.auth.userId, body);
  if (error) return apiError(error, 400);
  return apiSuccess(data, 201);
}
