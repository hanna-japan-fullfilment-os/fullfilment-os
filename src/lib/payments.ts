/**
 * Minimal payment processor. No provider is wired up yet — without
 * credentials for something like Stripe or a regional processor,
 * there's no real charge to make, so this simulates a successful
 * payment and returns `mocked: true` rather than pretending to have
 * taken money.
 *
 * IMPORTANT: in a real deployment, the transition from PENDING_PAYMENT
 * to PAID (`mark_shipment_paid`) should only ever be triggered by a
 * verified webhook from the payment provider — never called directly
 * from the customer's browser after a client-side "success" response,
 * since that's trivially spoofable. Right now, with no real provider,
 * the checkout flow calls `mark_shipment_paid` directly after this mock
 * resolves, which only works because nothing here is a real financial
 * transaction. When a real provider is wired in: verify the webhook
 * signature server-side, then call `mark_shipment_paid` from that
 * webhook handler — not from a page/action the customer's browser hits
 * directly.
 */
export interface CreatePaymentResult {
  ok: boolean;
  mocked: boolean;
  paymentReference: string;
  error?: string;
}

export async function createPayment(amountJpy: number, description: string): Promise<CreatePaymentResult> {
  if (!process.env.PAYMENT_PROVIDER_API_KEY) {
    const mockReference = `mock_${crypto.randomUUID()}`;
    console.log(`[payment:mock] ¥${amountJpy} — ${description} -> ${mockReference}`);
    return { ok: true, mocked: true, paymentReference: mockReference };
  }

  // Real provider integration goes here once PAYMENT_PROVIDER_API_KEY is
  // set — left unimplemented rather than guessing at a provider's API.
  return {
    ok: false,
    mocked: false,
    paymentReference: "",
    error: "No payment provider integration implemented yet",
  };
}
