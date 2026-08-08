import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createServiceRoleClient } from "@/lib/supabase/service";
import { apiError } from "./response";

export interface PartnerAuthContext {
  supabase: SupabaseClient;
  apiKeyId: string;
  scopes: string[];
}

/**
 * Verifies the X-API-Key header for partner/marketplace integrations —
 * these have no Supabase user session at all, so there's no JWT to
 * check. Uses the service-role client (like the Shopify webhook does)
 * since there's no auth.uid() for RLS to key off; this function IS the
 * authorization boundary, which is why it checks scopes explicitly
 * rather than relying on RLS to narrow anything.
 *
 * Only the SHA-256 hash of a key is ever stored — the real key is shown
 * once, at creation, in the admin UI, and never again.
 *
 * Also enforces rate limiting: rejects with 429 once a key exceeds its
 * rate_limit_per_minute, counted from api_request_logs. NOTE: the log
 * row this writes records the request at AUTH time, before the route
 * handler runs — so its status_code column reflects "this request was
 * allowed to proceed" (200), not necessarily the eventual response
 * status. That's an intentional simplification for the counting this
 * needs to do, not a bug — if you need accurate per-request status
 * logging later, that needs a second write after the handler completes,
 * which isn't built yet.
 */
export async function authenticatePartner(
  request: Request,
  requiredScope: string
): Promise<{ auth: PartnerAuthContext } | { error: Response }> {
  const apiKey = request.headers.get("x-api-key");

  if (!apiKey) {
    return { error: apiError("Missing X-API-Key header", 401, "missing_api_key") };
  }

  const keyHash = createHash("sha256").update(apiKey).digest("hex");
  const supabase = createServiceRoleClient();

  const { data: keyRecord } = await supabase
    .from("api_keys")
    .select("id, scopes, revoked_at, rate_limit_per_minute")
    .eq("key_hash", keyHash)
    .maybeSingle();

  if (!keyRecord || keyRecord.revoked_at) {
    return { error: apiError("Invalid or revoked API key", 401, "invalid_api_key") };
  }

  if (!keyRecord.scopes.includes(requiredScope)) {
    return {
      error: apiError(`This API key doesn't have the "${requiredScope}" scope`, 403, "insufficient_scope"),
    };
  }

  const oneMinuteAgo = new Date(Date.now() - 60_000).toISOString();
  const { count: recentRequestCount } = await supabase
    .from("api_request_logs")
    .select("id", { count: "exact", head: true })
    .eq("api_key_id", keyRecord.id)
    .gte("created_at", oneMinuteAgo);

  if ((recentRequestCount ?? 0) >= keyRecord.rate_limit_per_minute) {
    return {
      error: apiError(
        `Rate limit exceeded: ${keyRecord.rate_limit_per_minute} requests per minute`,
        429,
        "rate_limit_exceeded"
      ),
    };
  }

  const url = new URL(request.url);
  await supabase.from("api_request_logs").insert({
    api_key_id: keyRecord.id,
    method: request.method,
    path: url.pathname,
    status_code: 200,
  });

  // Best-effort, doesn't block the request.
  supabase.from("api_keys").update({ last_used_at: new Date().toISOString() }).eq("id", keyRecord.id).then();

  return { auth: { supabase, apiKeyId: keyRecord.id, scopes: keyRecord.scopes } };
}
