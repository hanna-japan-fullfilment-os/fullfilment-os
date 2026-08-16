import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { getShippingOptions, computeBillableWeightG } from "@/lib/shipping";

/**
 * GET /api/v1/shipping/rates?country=Brazil&weight=3200
 * GET /api/v1/shipping/rates?country=Brazil&jobId=<uuid>
 * Auth: Bearer <token>
 *
 * Two ways to specify weight:
 *
 * 1. `weight` (grams) — a raw number you already know, e.g. for
 *    checking rates before a job exists.
 * 2. `jobId` — a PACKED consolidation job you own. The billable weight
 *    (whichever is higher, actual or dimensional — Module 19) is
 *    computed server-side using the exact same formula
 *    create_shipment_draft uses, so what you see here is guaranteed to
 *    match what you'd actually be charged. Prefer this over computing
 *    weight yourself once a job exists — it's the only way to be sure
 *    the numbers agree with the database function that has the final
 *    say on price.
 *
 * This supersedes the earlier /api/shipping/options route from Module
 * 10 — same underlying getShippingOptions function, now under the
 * versioned /api/v1/ namespace. The old route still works unchanged.
 */
export async function GET(request: NextRequest) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const { searchParams } = new URL(request.url);
  const country = searchParams.get("country");
  const weightParam = searchParams.get("weight");
  const jobId = searchParams.get("jobId");

  if (!country) {
    return apiError("Missing required query param: country", 400, "invalid_request");
  }
  if (!weightParam && !jobId) {
    return apiError("Provide either weight (grams) or jobId", 400, "invalid_request");
  }

  let weightG: number;

  if (jobId) {
    const { data: job, error: jobError } = await authResult.auth.supabase
      .from("consolidation_jobs")
      .select("id")
      .eq("id", jobId)
      .eq("customer_id", authResult.auth.userId)
      .single();

    if (jobError || !job) return apiError("Job not found", 404);

    weightG = await computeBillableWeightG(authResult.auth.supabase, jobId);
  } else {
    weightG = Number(weightParam);
    if (!Number.isFinite(weightG) || weightG <= 0) {
      return apiError("weight must be a positive number, in grams", 400, "invalid_request");
    }
  }

  try {
    const options = await getShippingOptions(authResult.auth.supabase, country, weightG);
    return apiSuccess({ billableWeightG: weightG, options });
  } catch (err) {
    return apiError(err instanceof Error ? err.message : "Unknown error", 500);
  }
}
