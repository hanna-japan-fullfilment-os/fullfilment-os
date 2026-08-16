/**
 * JPY -> BRL exchange rate lookup. No live FX API key is configured
 * here, so this returns a fallback rate — clearly marked as such, not
 * presented as live — while leaving the real-call structure in place
 * for whichever provider you set up (exchangerate-api.com, Open
 * Exchange Rates, a bank's own API, etc. all follow a similar
 * "GET with an API key, parse a rates object" shape).
 *
 * The fallback rate is a rough illustrative figure, not tracked or
 * updated — every caller must treat `source: "fallback"` as a signal
 * to show the customer this is an approximation, per section 3's
 * explicit ask to "show a low/high estimate rather than false
 * precision" and "explain which costs are confirmed and which are
 * estimates."
 */

export interface ExchangeRateResult {
  rate: number;
  source: "live" | "fallback";
  fetchedAt: string;
}

// Illustrative only — real currency pairs move daily. Never treat this
// as accurate; it exists so the calculator has *something* to show
// before a real FX provider is configured, always labeled "fallback."
const FALLBACK_JPY_TO_BRL_RATE = 0.034;

export async function getJpyToBrlRate(): Promise<ExchangeRateResult> {
  const apiKey = process.env.EXCHANGE_RATE_API_KEY;

  if (!apiKey) {
    return { rate: FALLBACK_JPY_TO_BRL_RATE, source: "fallback", fetchedAt: new Date().toISOString() };
  }

  try {
    // exchangerate-api.com's shape, as an example — swap for whichever
    // provider you actually set up; the important part is the
    // "live"/"fallback" contract every caller relies on, not this
    // specific URL.
    const response = await fetch(`https://v6.exchangerate-api.com/v6/${apiKey}/pair/JPY/BRL`);
    if (!response.ok) {
      return { rate: FALLBACK_JPY_TO_BRL_RATE, source: "fallback", fetchedAt: new Date().toISOString() };
    }

    const data = await response.json();
    const rate = data?.conversion_rate;

    if (typeof rate !== "number" || rate <= 0) {
      return { rate: FALLBACK_JPY_TO_BRL_RATE, source: "fallback", fetchedAt: new Date().toISOString() };
    }

    return { rate, source: "live", fetchedAt: new Date().toISOString() };
  } catch {
    return { rate: FALLBACK_JPY_TO_BRL_RATE, source: "fallback", fetchedAt: new Date().toISOString() };
  }
}
