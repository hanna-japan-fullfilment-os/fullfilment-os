import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { enterRelease } from "@/lib/services/limited-releases";

/**
 * POST /api/v1/limited-releases/:id/enter
 * Auth: Bearer <token>
 * Body: { backupChoiceNotes? }
 *
 * A real upfront Stripe charge — "customer spending authorization"
 * honestly means a full charge here, not a hold, since no
 * payment-intent-with-manual-capture mechanism exists in this build.
 * Losing entries get a real automatic refund (see the drawing
 * function).
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const { data: release } = await authResult.auth.supabase.from("limited_releases").select("*").eq("id", id).single();
  if (!release) return apiError("Release not found", 404);
  if (release.status !== "ENTRY_OPEN") return apiError("Entries are not currently open for this release", 400);

  const body = await request.json().catch(() => ({}));
  const origin = request.nextUrl.origin;
  const result = await enterRelease(authResult.auth.supabase, release, authResult.auth.userId, origin, body.backupChoiceNotes);
  if (result.error) return apiError(result.error, 400);
  return apiSuccess({ checkoutUrl: result.checkoutUrl, mocked: result.mocked });
}
