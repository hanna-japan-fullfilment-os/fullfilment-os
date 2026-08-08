import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Verifies a Shopify webhook's HMAC signature. Unlike the Japan Post/
 * payment stubs elsewhere in this codebase, Shopify credentials are
 * something a real merchant already has — this is a genuine
 * implementation, not a mock, and is meant to be used with a real
 * SHOPIFY_WEBHOOK_SECRET from day one.
 *
 * IMPORTANT: this must be called with the exact raw request body bytes,
 * not a re-serialized/parsed-then-stringified version — Shopify signs
 * the literal bytes it sent, and re-serializing JSON can change
 * whitespace/key order enough to break verification.
 */
export function verifyShopifyWebhook(rawBody: string, hmacHeader: string | null): boolean {
  if (!hmacHeader || !process.env.SHOPIFY_WEBHOOK_SECRET) return false;

  const digest = createHmac("sha256", process.env.SHOPIFY_WEBHOOK_SECRET)
    .update(rawBody, "utf8")
    .digest("base64");

  const a = Buffer.from(digest);
  const b = Buffer.from(hmacHeader);
  if (a.length !== b.length) return false;

  return timingSafeEqual(a, b);
}

// Only the fields this app actually reads from a Shopify order webhook
// payload — Shopify's real payload has many more fields than this.
export interface ShopifyOrderWebhookPayload {
  id: number;
  order_number: number;
  email: string | null;
  customer: {
    id: number;
    email: string | null;
    first_name: string | null;
    last_name: string | null;
  } | null;
  line_items: {
    id: number;
    title: string;
    quantity: number;
    variant_id: number | null;
    sku: string | null;
  }[];
  note_attributes: { name: string; value: string }[];
  shipping_address: {
    country: string | null;
  } | null;
}

/**
 * CPF is expected to arrive as a Shopify order note attribute (the
 * simplest way to collect it without Shopify Plus checkout
 * extensibility — see the README section on checkout setup). Looks for
 * a few likely field-name variants since the exact name depends on how
 * the storefront/checkout form is configured.
 */
export function extractCpfFromOrder(payload: ShopifyOrderWebhookPayload): string | null {
  const candidates = ["cpf", "CPF", "customer_cpf", "tax_id"];
  const match = payload.note_attributes?.find((attr) => candidates.includes(attr.name));
  return match?.value ?? null;
}
