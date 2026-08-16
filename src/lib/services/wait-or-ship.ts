import type { SupabaseClient } from "@supabase/supabase-js";
import { getConsolidationRecommendations } from "./smart-consolidation";
import type { ShippingRate } from "@/lib/types";

export type WaitOrShipRecommendation = "SHIP_NOW" | "WAIT" | "INSUFFICIENT_DATA";

export interface PendingPurchase {
  requestId: string;
  description: string;
  expectedDeliveryDate: string | null;
}

export interface WaitOrShipResult {
  recommendation: WaitOrShipRecommendation;
  summary: string;
  currentStoredPackageCount: number;
  earliestStorageDeadline: string | null;
  freeStorageDaysRemaining: number | null;
  pendingPurchases: PendingPurchase[];
  daysUntilEarliestPendingArrival: number | null;
  shipNowEstimatedPriceJpy: number | null;
  estimatedSavingsIfWaitJpy: number | null;
  weightTierRiskNote: string | null;
  storageFeeNote: string;
  exchangeRateNote: string;
}

/**
 * Section 17's "wait or ship?" decision engine — explicitly framed in
 * the source document as needing to be "much more valuable than
 * merely displaying a storage countdown." Composes Module 22's Smart
 * Consolidation pricing math (reused, not re-derived) against the
 * customer's current STORED packages and, separately, against what
 * the total would look like if a pending purchase arrives first — the
 * same "real numbers or no numbers" discipline as Smart Box, the
 * pre-purchase risk report, and price intelligence.
 *
 * Two of the source document's eight listed factors are honestly
 * absent rather than estimated: this build has no automated storage-
 * fee billing (a pre-existing, documented gap from earlier in this
 * build) and no historical exchange-rate tracking (Module 23 only
 * ever holds the current live-or-fallback rate, never a trend) — both
 * are noted explicitly in the result rather than papered over with a
 * fabricated number.
 */
export async function getWaitOrShipRecommendation(
  supabase: SupabaseClient,
  customerId: string
): Promise<WaitOrShipResult> {
  const { data: storedPackages } = await supabase
    .from("packages")
    .select("id, weight_g, storage_free_until")
    .eq("customer_id", customerId)
    .eq("status", "STORED")
    .returns<{ id: string; weight_g: number | null; storage_free_until: string | null }[]>();

  const packages = storedPackages ?? [];

  const { data: pendingRequests } = await supabase
    .from("personal_shopping_requests")
    .select("id, description, quotations(expected_delivery_date, approved_at)")
    .eq("customer_id", customerId)
    .in("status", ["APPROVED", "PURCHASING"])
    .returns<
      { id: string; description: string; quotations: { expected_delivery_date: string | null; approved_at: string | null }[] }[]
    >();

  const pendingPurchases: PendingPurchase[] = (pendingRequests ?? []).map((r) => {
    const approvedQuote = r.quotations.find((q) => q.approved_at);
    return {
      requestId: r.id,
      description: r.description,
      expectedDeliveryDate: approvedQuote?.expected_delivery_date ?? null,
    };
  });

  if (packages.length === 0) {
    return {
      recommendation: "INSUFFICIENT_DATA",
      summary: "No packages currently in your warehouse to make a wait-or-ship recommendation about.",
      currentStoredPackageCount: 0,
      earliestStorageDeadline: null,
      freeStorageDaysRemaining: null,
      pendingPurchases,
      daysUntilEarliestPendingArrival: null,
      shipNowEstimatedPriceJpy: null,
      estimatedSavingsIfWaitJpy: null,
      weightTierRiskNote: null,
      storageFeeNote: "No storage fee billing has been automated yet — see the README.",
      exchangeRateNote: "Exchange-rate movement isn't tracked historically — only the current rate is available.",
    };
  }

  const earliestStorageDeadline = packages
    .map((p) => p.storage_free_until)
    .filter((d): d is string => d !== null)
    .sort()[0] ?? null;

  const freeStorageDaysRemaining = earliestStorageDeadline
    ? Math.ceil((new Date(earliestStorageDeadline).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
    : null;

  const daysUntilEarliestPendingArrival = pendingPurchases
    .map((p) => p.expectedDeliveryDate)
    .filter((d): d is string => d !== null)
    .map((d) => Math.ceil((new Date(d).getTime() - Date.now()) / (1000 * 60 * 60 * 24)))
    .sort((a, b) => a - b)[0] ?? null;

  const shipNowResult = await getConsolidationRecommendations(
    supabase,
    customerId,
    packages.map((p) => p.id)
  );
  const shipNowScenario = shipNowResult.scenarios.find((s) => s.label === "CHEAPEST") ?? shipNowResult.scenarios[0];
  const shipNowEstimatedPriceJpy = shipNowScenario?.estimatedPriceJpy ?? null;

  // "Estimated savings from waiting" — real math, but only computable
  // if there's actually a pending purchase with a known destination
  // and current weight to reason about. Uses the SAME shipping_rates
  // table Module 22/Smart Box already queries, comparing the current
  // weight's price tier against a rough combined-weight tier assuming
  // an average small-package addition (200g) — an explicit estimate,
  // not a measured fact, since no pending purchase has been weighed
  // yet.
  let estimatedSavingsIfWaitJpy: number | null = null;
  let weightTierRiskNote: string | null = null;

  const currentWeightG = packages.reduce((sum, p) => sum + (p.weight_g ?? 0), 0);
  if (currentWeightG > 0 && pendingPurchases.length > 0 && shipNowScenario) {
    const { data: rates } = await supabase
      .from("shipping_rates")
      .select("*")
      .eq("carrier", shipNowScenario.carrier)
      .returns<ShippingRate[]>();

    const currentTier = (rates ?? []).find((r) => currentWeightG >= r.weight_min_g && currentWeightG <= r.weight_max_g);
    const ESTIMATED_PENDING_ITEM_WEIGHT_G = 200;
    const combinedWeightG = currentWeightG + ESTIMATED_PENDING_ITEM_WEIGHT_G;
    const combinedTier = (rates ?? []).find((r) => combinedWeightG >= r.weight_min_g && combinedWeightG <= r.weight_max_g);

    if (currentTier && combinedTier) {
      if (combinedTier.id !== currentTier.id && combinedTier.price_jpy > currentTier.price_jpy) {
        weightTierRiskNote = `Waiting may push this shipment into a higher weight tier (¥${combinedTier.price_jpy.toLocaleString()} vs ¥${currentTier.price_jpy.toLocaleString()} for the current tier) if the pending item is larger than a small package.`;
      } else {
        // Per-shipment savings: two separate shipments (current tier
        // price twice) vs one combined shipment (combined tier price
        // once) — the real consolidation-discount logic Smart
        // Consolidation already demonstrates.
        const twoSeparateShipments = currentTier.price_jpy * 2;
        const oneCombinedShipment = combinedTier.price_jpy;
        estimatedSavingsIfWaitJpy = Math.max(0, twoSeparateShipments - oneCombinedShipment);
      }
    }
  }

  let recommendation: WaitOrShipRecommendation = "INSUFFICIENT_DATA";
  const narrativeParts: string[] = [];

  if (freeStorageDaysRemaining !== null && freeStorageDaysRemaining <= 0) {
    recommendation = "SHIP_NOW";
    narrativeParts.push("Free storage has already run out, so Hanna recommends shipping now.");
  } else if (daysUntilEarliestPendingArrival !== null && estimatedSavingsIfWaitJpy !== null && estimatedSavingsIfWaitJpy > 0) {
    const fitsStorageWindow = freeStorageDaysRemaining === null || daysUntilEarliestPendingArrival <= freeStorageDaysRemaining;
    if (fitsStorageWindow) {
      recommendation = "WAIT";
      narrativeParts.push(
        `Waiting ${daysUntilEarliestPendingArrival} more day${daysUntilEarliestPendingArrival === 1 ? "" : "s"} for your pending item is expected to save approximately ¥${estimatedSavingsIfWaitJpy.toLocaleString()}.`
      );
      if (freeStorageDaysRemaining !== null) {
        narrativeParts.push(`Your current items still have ${freeStorageDaysRemaining} free storage days, so Hanna recommends waiting.`);
      }
    } else {
      recommendation = "SHIP_NOW";
      narrativeParts.push(
        `Your pending item isn't expected for ${daysUntilEarliestPendingArrival} days, which would exceed your remaining ${freeStorageDaysRemaining} free storage days — Hanna recommends shipping now.`
      );
    }
  } else if (pendingPurchases.length === 0) {
    recommendation = "SHIP_NOW";
    narrativeParts.push("No pending purchases to wait for — Hanna recommends shipping your current items.");
  } else {
    narrativeParts.push("Not enough data yet to estimate savings from waiting — consider shipping now or checking back once the pending item has a confirmed delivery estimate.");
  }

  if (weightTierRiskNote) narrativeParts.push(weightTierRiskNote);

  return {
    recommendation,
    summary: narrativeParts.join(" "),
    currentStoredPackageCount: packages.length,
    earliestStorageDeadline,
    freeStorageDaysRemaining,
    pendingPurchases,
    daysUntilEarliestPendingArrival,
    shipNowEstimatedPriceJpy,
    estimatedSavingsIfWaitJpy,
    weightTierRiskNote,
    storageFeeNote: "No storage fee billing has been automated yet — see the README.",
    exchangeRateNote: "Exchange-rate movement isn't tracked historically — only the current rate is available.",
  };
}
