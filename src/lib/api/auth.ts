import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { createServiceRoleClient } from "@/lib/supabase/service";
import { apiError } from "./response";

export interface AuthenticatedRequest {
  supabase: SupabaseClient;
  userId: string;
}

// First-party clients (your own web/iOS/Android/warehouse apps) get a
// generous, fixed limit — this exists to catch a runaway client or
// compromised account hammering the API, not to meter legitimate usage
// the way partner API keys are metered. Unlike api_keys.rate_limit_per_minute,
// there's no per-user override table yet — a real per-user or
// per-client-type limit is a reasonable next step if this fixed value
// ever proves wrong in practice.
const FIRST_PARTY_RATE_LIMIT_PER_MINUTE = 300;

/**
 * Verifies the Authorization: Bearer <token> header against Supabase
 * Auth and returns a request-scoped Supabase client authenticated as
 * that exact token — not a service-role client. This is the standard,
 * correct pattern for a custom API on top of Supabase: RLS keeps
 * working exactly as it does in the rest of this codebase, because
 * auth.uid() resolves from the same real user JWT a browser session
 * would carry, just passed explicitly instead of via cookies.
 *
 * Every /api/v1/ route that acts on behalf of a logged-in user
 * (customer or staff) should start with this.
 */
export async function authenticateUser(
  request: Request
): Promise<{ auth: AuthenticatedRequest } | { error: Response }> {
  const authHeader = request.headers.get("authorization");
  const token = authHeader?.match(/^Bearer\s+(.+)$/i)?.[1];

  if (!token) {
    return { error: apiError("Missing Authorization: Bearer <token> header", 401, "missing_token") };
  }

  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false },
  });

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser(token);

  if (error || !user) {
    return { error: apiError("Invalid or expired token", 401, "invalid_token") };
  }

  const rateLimitError = await checkAndLogRequest(request, user.id);
  if (rateLimitError) return { error: rateLimitError };

  return { auth: { supabase, userId: user.id } };
}

/**
 * Shares the exact same counting mechanism as authenticatePartner
 * (src/lib/api/partner-auth.ts) — same table, same "count requests in
 * the last 60 seconds" query, just keyed by user_id instead of
 * api_key_id. Uses the service-role client for the log write/read
 * itself, since this is infrastructure bookkeeping, not a user-facing
 * data operation subject to RLS.
 */
async function checkAndLogRequest(request: Request, userId: string): Promise<Response | null> {
  const serviceClient = createServiceRoleClient();

  const oneMinuteAgo = new Date(Date.now() - 60_000).toISOString();
  const { count: recentRequestCount } = await serviceClient
    .from("api_request_logs")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .gte("created_at", oneMinuteAgo);

  if ((recentRequestCount ?? 0) >= FIRST_PARTY_RATE_LIMIT_PER_MINUTE) {
    return apiError(
      `Rate limit exceeded: ${FIRST_PARTY_RATE_LIMIT_PER_MINUTE} requests per minute`,
      429,
      "rate_limit_exceeded"
    );
  }

  const url = new URL(request.url);
  await serviceClient.from("api_request_logs").insert({
    user_id: userId,
    method: request.method,
    path: url.pathname,
    status_code: 200,
  });

  return null;
}

/**
 * Same as authenticateUser, but additionally requires the token belongs
 * to WAREHOUSE or ADMIN staff — for endpoints like photo upload that
 * only staff/warehouse tools should call.
 */
export async function authenticateStaff(
  request: Request
): Promise<{ auth: AuthenticatedRequest } | { error: Response }> {
  const result = await authenticateUser(request);
  if ("error" in result) return result;

  const { data: profile } = await result.auth.supabase
    .from("profiles")
    .select("role")
    .eq("id", result.auth.userId)
    .single();

  if (!profile || !["WAREHOUSE", "ADMIN"].includes(profile.role)) {
    return { error: apiError("Staff access required", 403, "forbidden") };
  }

  return result;
}
