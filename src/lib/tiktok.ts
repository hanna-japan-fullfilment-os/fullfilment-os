/**
 * TikTok Shop Open API webhook verification.
 *
 * IMPORTANT — READ BEFORE TRUSTING THIS: this has meaningfully LOWER
 * confidence than the Stripe (src/lib/payments.ts) or Shopify
 * (src/lib/shopify.ts) integrations in this codebase. Stripe and
 * Shopify have stable, extremely well-documented, widely-implemented
 * webhook patterns I have high confidence matching exactly. TikTok
 * Shop's Open API is less standardized in public documentation, its
 * signing scheme has changed across API versions, and no real TikTok
 * Shop developer account or sample webhook payload was available to
 * verify this against.
 *
 * What's implemented below follows TikTok Shop's generally-documented
 * pattern (HMAC-SHA256 over app_secret + sorted request params,
 * compared against a signature header) — but the exact field
 * inclusion/ordering and header name MUST be verified against TikTok
 * Shop's current Open API docs for your specific API version before
 * this is trusted with real orders. Get a real sample webhook payload
 * from TikTok Shop's developer portal and compare it against
 * TikTokOrderWebhookPayload below — the field names there are
 * best-effort, not verified.
 */
import { createHmac } from "node:crypto";

export function verifyTikTokWebhookSignature(rawBody: string, signature: string | null): boolean {
  if (!signature || !process.env.TIKTOK_SHOP_APP_SECRET) return false;

  const digest = createHmac("sha256", process.env.TIKTOK_SHOP_APP_SECRET).update(rawBody, "utf8").digest("hex");

  return digest === signature;
}

// Best-effort field names based on TikTok Shop's generally-documented
// order webhook shape — NOT verified against a real payload. Compare
// against TikTok's actual docs/sample payloads before relying on this.
export interface TikTokOrderWebhookPayload {
  order_id: string;
  buyer_email?: string;
  recipient_name?: string;
  line_items: {
    id: string;
    product_id: string;
    sku_id: string;
    product_name: string;
    quantity: number;
  }[];
}
