import type { SupabaseClient } from "@supabase/supabase-js";
import { calculateLandedCost } from "./landed-cost";

export type PriceObservationSource = "QUOTATION" | "CONCIERGE_SEARCH" | "PACKAGE_DECLARED_VALUE" | "MANUAL_STAFF_ENTRY";
export type PriceLevel = "UNUSUALLY_LOW" | "TYPICAL" | "UNUSUALLY_HIGH" | "INSUFFICIENT_DATA";

export interface PriceObservationInput {
  productId?: string;
  productName: string;
  source: PriceObservationSource;
  priceJpy: number;
  sourceReference?: string;
  recordedBy?: string;
}

/**
 * Section 16's "product price-history system" — records a REAL price
 * exactly as Hanna's own systems actually encounter it (a quotation
 * staff created, a listing the concierge found, a package's declared
 * value), building genuine history over time rather than fabricating
 * trend numbers the same way "Trending in Japan" (Module 29) avoided
 * fabricating trend data. Best-effort by design — never blocks the
 * calling flow if it fails, matching how the concierge integration
 * calls this (fire-and-forget).
 */
export async function recordPriceObservation(supabase: SupabaseClient, input: PriceObservationInput): Promise<void> {
  await supabase.from("price_observations").insert({
    product_id: input.productId || null,
    product_name: input.productName,
    source: input.source,
    price_jpy: Math.round(input.priceJpy),
    source_reference: input.sourceReference || null,
    recorded_by: input.recordedBy || null,
  });
}

export interface PriceHistorySummary {
  observationCount: number;
  currentPriceJpy: number;
  typicalPriceJpy: number | null;
  lowestObservedPriceJpy: number | null;
  priceLevel: PriceLevel;
  recentAvailabilityCount: number;
  earliestObservedAt: string | null;
}

/**
 * Matches on product_id when known, otherwise falls back to a
 * case-insensitive product_name match — most personal-shopping
 * requests and concierge searches never get linked to a catalog
 * product, so name-matching is how most real history actually
 * accumulates in practice, not the exception case.
 */
export async function getPriceHistory(
  supabase: SupabaseClient,
  params: { productId?: string; productName: string; currentPriceJpy: number }
): Promise<PriceHistorySummary> {
  let query = supabase
    .from("price_observations")
    .select("price_jpy, observed_at")
    .order("observed_at", { ascending: false });

  query = params.productId
    ? query.eq("product_id", params.productId)
    : query.ilike("product_name", params.productName);

  const { data } = await query.returns<{ price_jpy: number; observed_at: string }[]>();
  const observations = data ?? [];

  if (observations.length === 0) {
    return {
      observationCount: 0,
      currentPriceJpy: params.currentPriceJpy,
      typicalPriceJpy: null,
      lowestObservedPriceJpy: null,
      priceLevel: "INSUFFICIENT_DATA",
      recentAvailabilityCount: 0,
      earliestObservedAt: null,
    };
  }

  const prices = observations.map((o) => o.price_jpy);
  const typicalPriceJpy = Math.round(prices.reduce((sum, p) => sum + p, 0) / prices.length);
  const lowestObservedPriceJpy = Math.min(...prices);

  const ninetyDaysAgo = new Date();
  ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90);
  const recentAvailabilityCount = observations.filter((o) => new Date(o.observed_at) >= ninetyDaysAgo).length;

  let priceLevel: PriceLevel = "INSUFFICIENT_DATA";
  if (prices.length >= 3) {
    const deviation = (params.currentPriceJpy - typicalPriceJpy) / typicalPriceJpy;
    priceLevel = deviation <= -0.2 ? "UNUSUALLY_LOW" : deviation >= 0.2 ? "UNUSUALLY_HIGH" : "TYPICAL";
  }

  return {
    observationCount: prices.length,
    currentPriceJpy: params.currentPriceJpy,
    typicalPriceJpy,
    lowestObservedPriceJpy,
    priceLevel,
    recentAvailabilityCount,
    earliestObservedAt: observations[observations.length - 1].observed_at,
  };
}

export interface BrazilReferencePrice {
  priceBrlLow: number;
  priceBrlHigh: number;
  sourceDescription: string | null;
  lastReviewedAt: string;
}

/**
 * This build has no live or historical access to Brazilian
 * marketplace data — staff-entered manual research only, same honesty
 * posture as landed_cost_rules and carrier_restrictions: a real number
 * only once someone has actually looked it up, dated so staleness is
 * visible, never fabricated or estimated by a model.
 */
export async function getBrazilReferencePrice(
  supabase: SupabaseClient,
  params: { productId?: string; productName: string }
): Promise<BrazilReferencePrice | null> {
  let query = supabase.from("brazil_reference_prices").select("*").order("created_at", { ascending: false }).limit(1);
  query = params.productId ? query.eq("product_id", params.productId) : query.ilike("product_name", params.productName);

  const { data } = await query.returns<
    { price_brl_low: number; price_brl_high: number; source_description: string | null; last_reviewed_at: string }[]
  >();

  if (!data || data.length === 0) return null;
  const row = data[0];
  return {
    priceBrlLow: row.price_brl_low,
    priceBrlHigh: row.price_brl_high,
    sourceDescription: row.source_description,
    lastReviewedAt: row.last_reviewed_at,
  };
}

export interface PriceIntelligenceReport {
  history: PriceHistorySummary;
  estimatedFinalCostBrlLow: number | null;
  estimatedFinalCostBrlHigh: number | null;
  landedCostRuleVersion: string | null;
  brazilReference: BrazilReferencePrice | null;
  estimatedSavingsBrlLow: number | null;
  estimatedSavingsBrlHigh: number | null;
  summary: string;
}

/**
 * The composed report matching Section 16's own example message
 * format: "This item costs R$430 in Japan. After estimated services,
 * shipping and taxes, the expected final cost is R$720–810. Similar
 * products in Brazil currently sell around R$1,150." Every clause
 * traces to a real source — history from price_observations, the
 * final-cost range from Module 23's calculateLandedCost, the Brazil
 * comparison only appears if a staff member has actually researched
 * one. The calculation clearly distinguishes verified prices (history,
 * Brazil reference) from estimates (the landed-cost range) — Section
 * 16's own explicit requirement.
 */
export async function getPriceIntelligence(
  supabase: SupabaseClient,
  params: {
    productId?: string;
    productName: string;
    currentPriceJpy: number;
    destinationCountry: string;
    destinationState?: string;
  }
): Promise<PriceIntelligenceReport> {
  const [history, brazilReference, landedCost] = await Promise.all([
    getPriceHistory(supabase, params),
    getBrazilReferencePrice(supabase, params),
    calculateLandedCost(supabase, {
      productPriceJpy: params.currentPriceJpy,
      destinationCountry: params.destinationCountry,
      destinationState: params.destinationState,
    }),
  ]);

  const estimatedFinalCostBrlLow = landedCost.breakdown?.totalLowBrl ?? null;
  const estimatedFinalCostBrlHigh = landedCost.breakdown?.totalHighBrl ?? null;

  const estimatedSavingsBrlLow =
    brazilReference && estimatedFinalCostBrlHigh !== null
      ? Math.round((brazilReference.priceBrlLow - estimatedFinalCostBrlHigh) * 100) / 100
      : null;
  const estimatedSavingsBrlHigh =
    brazilReference && estimatedFinalCostBrlLow !== null
      ? Math.round((brazilReference.priceBrlHigh - estimatedFinalCostBrlLow) * 100) / 100
      : null;

  const parts: string[] = [];
  if (estimatedFinalCostBrlLow !== null && estimatedFinalCostBrlHigh !== null) {
    parts.push(
      `After estimated services, shipping and taxes, the expected final cost is R$${estimatedFinalCostBrlLow.toFixed(0)}–${estimatedFinalCostBrlHigh.toFixed(0)} (verified: current price; estimated: everything else).`
    );
  }
  if (history.priceLevel === "UNUSUALLY_HIGH") {
    parts.push(`This price is unusually high compared to ${history.observationCount} prior observations.`);
  } else if (history.priceLevel === "UNUSUALLY_LOW") {
    parts.push(`This price is unusually low compared to ${history.observationCount} prior observations — worth a quick sanity check.`);
  } else if (history.priceLevel === "TYPICAL") {
    parts.push(`This is in line with ${history.observationCount} prior observations.`);
  } else {
    parts.push("Not enough price history yet to say whether this is typical.");
  }
  if (brazilReference) {
    parts.push(
      `Similar products in Brazil currently sell around R$${brazilReference.priceBrlLow.toFixed(0)}–${brazilReference.priceBrlHigh.toFixed(0)} (staff-researched ${brazilReference.lastReviewedAt}).`
    );
  }

  return {
    history,
    estimatedFinalCostBrlLow,
    estimatedFinalCostBrlHigh,
    landedCostRuleVersion: landedCost.breakdown?.ruleVersion ?? null,
    brazilReference,
    estimatedSavingsBrlLow,
    estimatedSavingsBrlHigh,
    summary: parts.join(" "),
  };
}
