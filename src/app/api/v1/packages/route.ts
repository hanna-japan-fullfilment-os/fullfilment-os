import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { authenticatePartner } from "@/lib/api/partner-auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { listPackagesForCustomer, createTrackingPackage } from "@/lib/services/packages";
import { findOrCreateCustomerProfile } from "@/lib/customer-provisioning";

/**
 * GET /api/v1/packages
 * Auth: Bearer <token> (first-party — web, iOS, Android, warehouse tools)
 *
 * Lists the authenticated customer's own packages.
 */
export async function GET(request: NextRequest) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const { data, error } = await listPackagesForCustomer(authResult.auth.supabase, authResult.auth.userId);
  if (error) return apiError(error, 500);
  return apiSuccess(data);
}

/**
 * POST /api/v1/packages
 *
 * Two ways to call this, matching the two trust levels this API
 * supports:
 *
 * 1. Bearer <token> — a customer registering their own tracking number.
 *    Body: { trackingNumber, merchant, description?, expectedArrivalDate? }
 *
 * 2. X-API-Key: <key> (partner/marketplace integrations, requires the
 *    "packages:write" scope) — registers a package on behalf of a
 *    customer identified by email, auto-provisioning a Hanna Japan
 *    account for them if they don't have one yet (same mechanism as
 *    the Shopify webhook — see src/lib/customer-provisioning.ts).
 *    Body: { customerEmail, customerFullName?, trackingNumber?, merchant, description? }
 */
export async function POST(request: NextRequest) {
  const body = await request.json();

  if (request.headers.get("authorization")) {
    const authResult = await authenticateUser(request);
    if ("error" in authResult) return authResult.error;

    const { data, error } = await createTrackingPackage(authResult.auth.supabase, authResult.auth.userId, {
      trackingNumber: body.trackingNumber,
      merchant: body.merchant,
      description: body.description,
      expectedArrivalDate: body.expectedArrivalDate,
    });

    if (error) return apiError(error, 400);
    return apiSuccess(data, 201);
  }

  if (request.headers.get("x-api-key")) {
    const partnerResult = await authenticatePartner(request, "packages:write");
    if ("error" in partnerResult) return partnerResult.error;

    if (!body.customerEmail || !body.merchant) {
      return apiError("customerEmail and merchant are required", 400, "invalid_request");
    }

    const provisioned = await findOrCreateCustomerProfile(
      partnerResult.auth.supabase,
      body.customerEmail,
      body.customerFullName
    );

    if (!provisioned.profileId) {
      return apiError(provisioned.error ?? "Could not find or create customer account", 502, "provisioning_failed");
    }

    const { data, error } = await partnerResult.auth.supabase
      .from("packages")
      .insert({
        customer_id: provisioned.profileId,
        tracking_number: body.trackingNumber || null,
        merchant: body.merchant,
        description: body.description || null,
        status: "EXPECTED",
        source: "API_PARTNER",
        created_via_api_key_id: partnerResult.auth.apiKeyId,
      })
      .select()
      .single();

    if (error) return apiError(error.message, 400);
    return apiSuccess({ ...data, accountCreated: provisioned.created }, 201);
  }

  return apiError(
    "Authenticate with either 'Authorization: Bearer <token>' or 'X-API-Key: <key>'",
    401,
    "missing_authentication"
  );
}
