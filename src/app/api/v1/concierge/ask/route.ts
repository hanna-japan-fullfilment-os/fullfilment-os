import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { askConcierge, enrichSuggestionsWithLandedCost } from "@/lib/concierge";

/**
 * POST /api/v1/concierge/ask
 * Auth: Bearer <token>
 * Body: {
 *   message: string,
 *   conversationHistory?: [{role: "user"|"assistant", content: string}],
 *   imageBase64?: string,
 *   imageMediaType?: string
 * }
 *
 * Module 26 — Section 6's AI shopping concierge. Uses Claude with real
 * web search (see src/lib/concierge.ts for the honest limitation on
 * search coverage). Stateless — the caller resends the full
 * conversation history each turn, same pattern the Anthropic API
 * itself uses; nothing is persisted server-side.
 *
 * Module 33/15: when the model returns multiple suggestions, each is
 * enriched with a real landed-cost range (Module 23) and a delivery
 * estimate from real shipping_rates data — Section 15's "smart
 * quotation comparison." Requires the caller's profile to have a
 * destination country; if not, suggestions are returned unenriched
 * rather than blocking the response.
 */
export async function POST(request: NextRequest) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const body = await request.json();
  if (!body.message) {
    return apiError("message is required", 400, "invalid_request");
  }

  const result = await askConcierge(
    body.message,
    Array.isArray(body.conversationHistory) ? body.conversationHistory : [],
    body.imageBase64,
    body.imageMediaType
  );

  if (result.error && !result.reply) {
    return apiError(result.error, result.mocked ? 501 : 502);
  }

  let suggestions = result.suggestions;
  if (suggestions.length > 0) {
    const { data: profile } = await authResult.auth.supabase
      .from("profiles")
      .select("country, state_province")
      .eq("id", authResult.auth.userId)
      .single();

    if (profile?.country) {
      suggestions = await enrichSuggestionsWithLandedCost(
        authResult.auth.supabase,
        suggestions,
        profile.country,
        profile.state_province || undefined
      );
    }
  }

  return apiSuccess({ reply: result.reply, suggestions, mocked: result.mocked });
}
