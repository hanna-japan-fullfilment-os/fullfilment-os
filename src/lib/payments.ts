/**
 * Real Stripe Checkout integration. Without STRIPE_SECRET_KEY, this
 * still simulates a successful payment (mocked: true) — same as
 * before — so the rest of the app stays testable without a real
 * payment account. With it set, this creates a real Stripe Checkout
 * Session and returns a URL to redirect the customer to.
 *
 * THE SECURITY PROPERTY THAT MATTERS: when a real Stripe session is
 * created, mark_shipment_paid is NOT called here, and must never be
 * called from anywhere the customer's browser can directly trigger.
 * It's only called from the verified webhook handler
 * (src/app/api/webhooks/stripe/route.ts), after Stripe's signature is
 * checked. A customer visiting a "success" URL proves nothing by
 * itself — anyone could type that URL in manually without having paid
 * a cent. Only a real, signature-verified webhook event proves a
 * charge actually happened. The mock path is the one exception: since
 * there's no real charge to wait on, the mock marks the shipment paid
 * immediately (matching the original dev/test behavior) — that
 * shortcut is safe ONLY because it's not a real financial transaction.
 */
import Stripe from "stripe";

let stripeClient: Stripe | null = null;

function getStripeClient(): Stripe | null {
  if (!process.env.STRIPE_SECRET_KEY) return null;
  if (!stripeClient) {
    stripeClient = new Stripe(process.env.STRIPE_SECRET_KEY);
  }
  return stripeClient;
}

export interface CreateCheckoutSessionResult {
  ok: boolean;
  mocked: boolean;
  checkoutUrl: string | null;
  sessionId: string;
  error?: string;
}

/**
 * `currency` and `metadata` are generic on purpose — this is used for
 * both shipment payment (JPY) and quotation approval payment (BRL,
 * Module 21). JPY is zero-decimal in Stripe (unit_amount IS the whole
 * yen amount); BRL is a standard 2-decimal currency (unit_amount is
 * CENTAVOS — the real amount × 100). Mixing these up is an easy,
 * expensive mistake with real money, which is why it's handled here
 * once rather than left for each caller to get right independently.
 */
const ZERO_DECIMAL_CURRENCIES = new Set(["jpy"]);

export async function createPaymentCheckoutSession(
  currency: "jpy" | "brl",
  amount: number,
  description: string,
  metadata: Record<string, string>,
  successUrl: string,
  cancelUrl: string
): Promise<CreateCheckoutSessionResult> {
  const stripe = getStripeClient();

  if (!stripe) {
    const mockSessionId = `mock_session_${crypto.randomUUID()}`;
    console.log(`[payments:mock] checkout session, ${currency.toUpperCase()} ${amount} -> ${mockSessionId}`);
    return { ok: true, mocked: true, checkoutUrl: null, sessionId: mockSessionId };
  }

  try {
    const unitAmount = ZERO_DECIMAL_CURRENCIES.has(currency) ? Math.round(amount) : Math.round(amount * 100);

    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      line_items: [
        {
          price_data: {
            currency,
            product_data: { name: description },
            unit_amount: unitAmount,
          },
          quantity: 1,
        },
      ],
      metadata,
      success_url: successUrl,
      cancel_url: cancelUrl,
    });

    return { ok: true, mocked: false, checkoutUrl: session.url, sessionId: session.id };
  } catch (err) {
    return {
      ok: false,
      mocked: false,
      checkoutUrl: null,
      sessionId: "",
      error: err instanceof Error ? err.message : "Stripe checkout session creation failed",
    };
  }
}

/**
 * Verifies a Stripe webhook's signature against the RAW request body —
 * same requirement as the Shopify webhook (src/lib/shopify.ts): this
 * must be called with the exact bytes Stripe sent, not a re-parsed/
 * re-serialized version, or the signature won't match. Returns null on
 * any failure (missing config, invalid signature, malformed payload) —
 * callers should treat null as "reject this request," never assume a
 * null event but proceed anyway.
 */
export function verifyStripeWebhookSignature(rawBody: string, signature: string): Stripe.Event | null {
  const stripe = getStripeClient();
  if (!stripe || !process.env.STRIPE_WEBHOOK_SECRET) return null;

  try {
    return stripe.webhooks.constructEvent(rawBody, signature, process.env.STRIPE_WEBHOOK_SECRET);
  } catch {
    return null;
  }
}
