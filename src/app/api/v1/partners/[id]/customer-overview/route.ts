import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { createServiceRoleClient } from "@/lib/supabase/service";
import { getPartnerCustomerOverview } from "@/lib/services/white-label-partners";

/**
 * GET /api/v1/partners/:id/customer-overview
 * Auth: Bearer <token>
 *
 * Module 66 — Section 47's "customer data exchange." A partner member
 * is an ordinary customer-role user, not is_staff() — normal RLS
 * would silently return nothing for cross-customer data like this, it
 * wouldn't error. So authorization is verified explicitly first, via
 * the real is_partner_member() function called through the caller's
 * own restricted, authenticated client (safe — it only returns a
 * boolean and can't be spoofed, since it checks auth.uid() itself).
 * Only after that succeeds does this elevate to a service-role client
 * for the actual cross-customer read — the same "verify, then
 * elevate" shape a webhook uses, applied here for a real client-facing
 * endpoint rather than a webhook, which is new for this codebase and
 * worth being explicit about.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;

  const { data: isMember, error: membershipError } = await authResult.auth.supabase.rpc("is_partner_member", { p_partner_id: id });
  if (membershipError || !isMember) return apiError("Not a member of this partner account", 403);

  const serviceClient = createServiceRoleClient();
  const overview = await getPartnerCustomerOverview(serviceClient, id);
  return apiSuccess(overview);
}
