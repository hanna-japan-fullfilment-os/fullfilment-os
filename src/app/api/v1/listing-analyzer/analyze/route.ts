import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { analyzeListing } from "@/lib/services/listing-analyzer";

/**
 * POST /api/v1/listing-analyzer/analyze
 * Auth: Bearer <token>
 * Body: { listingUrl?: string, listingText?: string }
 *
 * Module 32 — Section 13's auction/second-hand marketplace assistant.
 * Translates a Mercari/Yahoo Auctions/Rakuma listing and flags known
 * risky Japanese listing phrasing. Uses Claude with real web search
 * when given a URL (same integration as Module 26's concierge).
 */
export async function POST(request: NextRequest) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const body = await request.json();
  if (!body.listingUrl && !body.listingText) {
    return apiError("Provide listingUrl or listingText", 400, "invalid_request");
  }

  const result = await analyzeListing(body.listingUrl, body.listingText);

  if (result.error && !result.translatedSummary) {
    return apiError(result.error, result.mocked ? 501 : 502);
  }

  return apiSuccess(result);
}
