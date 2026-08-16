import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { createSourcingRequest, listMySourcingRequests } from "@/lib/services/sourcing-agent";

/** GET /api/v1/sourcing-requests — Auth: Bearer <token>. Module 46 — Section 27. */
export async function GET(request: NextRequest) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const requests = await listMySourcingRequests(authResult.auth.supabase, authResult.auth.userId);
  return apiSuccess(requests);
}

/**
 * POST /api/v1/sourcing-requests
 * Auth: Bearer <token>
 * Body: { description, maxPriceBrl?, conditionRequirement?, autoApprovalEnabled?, autoApprovalBudgetBrl? }
 */
export async function POST(request: NextRequest) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const body = await request.json();
  if (!body.description) return apiError("description is required", 400, "invalid_request");

  const { data, error } = await createSourcingRequest(authResult.auth.supabase, authResult.auth.userId, {
    description: body.description,
    maxPriceBrl: body.maxPriceBrl,
    conditionRequirement: body.conditionRequirement,
    autoApprovalEnabled: body.autoApprovalEnabled,
    autoApprovalBudgetBrl: body.autoApprovalBudgetBrl,
  });

  if (error) return apiError(error, 400);
  return apiSuccess(data, 201);
}
