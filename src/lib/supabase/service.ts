import { createClient } from "@supabase/supabase-js";

/**
 * Service-role client: bypasses RLS entirely. This is correct and
 * necessary for webhook handlers (Shopify has no Supabase session to
 * authenticate against RLS with), but it means every check RLS would
 * normally give you for free has to be done explicitly in the code that
 * uses this client. Only import this in genuinely trusted, server-only
 * code — never in anything reachable from a client component, and never
 * alongside user-supplied input without validating it first.
 */
export function createServiceRoleClient() {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error("SUPABASE_SERVICE_ROLE_KEY is not set");
  }

  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
