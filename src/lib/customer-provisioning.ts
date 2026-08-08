import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * findOrCreateCustomerProfile: the shared "an order arrived for someone
 * who might not have an account yet" logic, used by every order
 * channel — the Shopify webhook, and the staff-facing multi-channel
 * order form for WhatsApp/TikTok/anything else that doesn't have (or
 * doesn't have here) a real webhook integration.
 *
 * Must be called with a SERVICE ROLE client — creating an auth user
 * requires the admin API, which the anon/authenticated keys can't call.
 *
 * When no profile matches, this uses Supabase's own admin invite API
 * (`auth.admin.inviteUserByEmail`) rather than trying to fabricate a
 * password. That's the correct primitive here: it creates a real
 * `auth.users` row (which Module 1's `handle_new_user` trigger already
 * turns into a `profiles` row, and Module 2's
 * `handle_new_customer_profile` trigger already turns into a
 * `warehouse_accounts` row — nothing new needed there) and sends the
 * customer Supabase's built-in invite email so they can set their own
 * password. The account and warehouse code exist immediately, before
 * the customer ever clicks the invite link — enough to attach a
 * package to them right away.
 *
 * IMPORTANT: Supabase's default email sending has real rate limits and
 * is not meant for production volume — configure custom SMTP under
 * Authentication → Settings before this matters at real order volume,
 * or invited customers may not reliably receive the email.
 */
export interface ProvisionResult {
  profileId: string | null;
  created: boolean;
  error?: string;
}

export async function findOrCreateCustomerProfile(
  supabase: SupabaseClient,
  email: string,
  fullName?: string
): Promise<ProvisionResult> {
  const normalizedEmail = email.trim().toLowerCase();
  if (!normalizedEmail) {
    return { profileId: null, created: false, error: "No email provided" };
  }

  const { data: existing } = await supabase
    .from("profiles")
    .select("id")
    .ilike("email", normalizedEmail)
    .maybeSingle();

  if (existing) {
    return { profileId: existing.id, created: false };
  }

  const { data: invited, error } = await supabase.auth.admin.inviteUserByEmail(normalizedEmail, {
    data: { full_name: fullName ?? "" },
  });

  if (error || !invited?.user) {
    return { profileId: null, created: false, error: error?.message ?? "Failed to create account" };
  }

  return { profileId: invited.user.id, created: true };
}
