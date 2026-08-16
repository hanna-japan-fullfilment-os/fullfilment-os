import { NextRequest } from "next/server";
import { authenticateStaff } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { createCampaign, listAllCampaignsForStaff } from "@/lib/services/group-buy";

/** GET /api/v1/staff/group-buys — Auth: Bearer <token>, staff only. Every campaign regardless of status. */
export async function GET(request: NextRequest) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const campaigns = await listAllCampaignsForStaff(authResult.auth.supabase);
  return apiSuccess(campaigns);
}

/**
 * POST /api/v1/staff/group-buys
 * Auth: Bearer <token>, staff only.
 * Body: { title, description?, minParticipants, maxParticipants?, deadline, estimatedPriceBrl, refundConditions, shippingEstimateDaysMin?, shippingEstimateDaysMax? }
 */
export async function POST(request: NextRequest) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const body = await request.json();
  if (!body.title || !body.minParticipants || !body.deadline || !body.estimatedPriceBrl || !body.refundConditions) {
    return apiError(
      "title, minParticipants, deadline, estimatedPriceBrl, and refundConditions are required",
      400,
      "invalid_request"
    );
  }

  const { data, error } = await createCampaign(authResult.auth.supabase, authResult.auth.userId, {
    title: body.title,
    description: body.description,
    minParticipants: body.minParticipants,
    maxParticipants: body.maxParticipants,
    deadline: body.deadline,
    estimatedPriceBrl: body.estimatedPriceBrl,
    refundConditions: body.refundConditions,
    shippingEstimateDaysMin: body.shippingEstimateDaysMin,
    shippingEstimateDaysMax: body.shippingEstimateDaysMax,
  });

  if (error) return apiError(error, 400);
  return apiSuccess(data, 201);
}
