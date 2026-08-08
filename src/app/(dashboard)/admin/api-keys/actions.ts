"use server";

import { randomBytes, createHash } from "node:crypto";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

const AVAILABLE_SCOPES = ["packages:read", "packages:write"] as const;

/**
 * The real key is returned exactly once, here, and never again — only
 * its SHA-256 hash is stored. If it's lost, the only fix is revoking it
 * and issuing a new one, same as any real API key system (Stripe,
 * GitHub, etc.). If a webhookUrl is provided, a signing secret is
 * generated and returned alongside the key — also shown only this
 * once — so the partner can verify the X-Hanna-Signature header on
 * webhook deliveries.
 */
export async function createApiKey(
  name: string,
  scopes: string[],
  webhookUrl?: string
): Promise<{ error: string | null; apiKey: string | null; webhookSecret: string | null }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { error: "Not signed in", apiKey: null, webhookSecret: null };

  const validScopes = scopes.filter((s) => (AVAILABLE_SCOPES as readonly string[]).includes(s));
  if (validScopes.length === 0) {
    return { error: "At least one valid scope is required", apiKey: null, webhookSecret: null };
  }

  const rawKey = `hjp_live_${randomBytes(24).toString("hex")}`;
  const keyHash = createHash("sha256").update(rawKey).digest("hex");
  const keyPrefix = rawKey.slice(0, 16);
  const webhookSecret = webhookUrl ? `whsec_${randomBytes(24).toString("hex")}` : null;

  // RLS ("api_keys: admin all") rejects this for non-admins at the
  // database.
  const { error } = await supabase.from("api_keys").insert({
    name,
    key_hash: keyHash,
    key_prefix: keyPrefix,
    scopes: validScopes,
    created_by: user.id,
    webhook_url: webhookUrl || null,
    webhook_secret: webhookSecret,
  });

  if (error) return { error: error.message, apiKey: null, webhookSecret: null };

  revalidatePath("/admin/api-keys");
  return { error: null, apiKey: rawKey, webhookSecret };
}

export async function revokeApiKey(keyId: string): Promise<{ error: string | null }> {
  const supabase = await createClient();

  const { error } = await supabase
    .from("api_keys")
    .update({ revoked_at: new Date().toISOString() })
    .eq("id", keyId);

  if (error) return { error: error.message };

  revalidatePath("/admin/api-keys");
  return { error: null };
}
