import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { getPackageDigitalTwin } from "@/lib/services/package-digital-twin";

/**
 * GET /api/v1/packages/:id/digital-twin
 * Auth: Bearer <token> — RLS restricts this to packages the caller
 * owns (customer) or all packages (staff).
 *
 * Module 37 — Section 18. One unified view composing weight,
 * dimensions, photos, hazard flags, inspection evidence (Module 24),
 * and chain-of-custody events (Module 5) — everything the source
 * document asks for except the explicitly-hedged "eventually" 3D box
 * visualization.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const twin = await getPackageDigitalTwin(authResult.auth.supabase, id);
  if (!twin) return apiError("Package not found", 404);
  return apiSuccess(twin);
}
