import type { SupabaseClient } from "@supabase/supabase-js";
import { getJpyToBrlRate } from "@/lib/exchange-rate";
import { getShippingOptions } from "@/lib/shipping";
import type { ShippingRate } from "@/lib/types";

export interface LandedCostInput {
  productPriceJpy: number;
  domesticShippingJpy?: number;
  serviceFeeJpy?: number;
  insuranceJpy?: number;
  estimatedIntlShippingJpy?: number;
  intlShippingIsConfirmed?: boolean;
  destinationCountry: string;
  destinationState?: string;
  carrierType?: string;
  weightG?: number;
}

export interface LandedCostBreakdown {
  productPriceJpy: number;
  domesticShippingJpy: number;
  serviceFeeJpy: number;
  intlShippingJpy: number;
  intlShippingIsConfirmed: boolean;
  insuranceJpy: number;
  subtotalJpy: number;
  exchangeRate: number;
  exchangeRateSource: "live" | "fallback";
  subtotalBrl: number;
  estimatedTaxLowBrl: number;
  estimatedTaxHighBrl: number;
  totalLowBrl: number;
  totalHighBrl: number;
  ruleVersion: string;
  ruleNeedsVerification: boolean;
  carrierType: string | null;
  currencyRateBasis: string | null;
  customsValueBasis: string | null;
  shippingComparison: ShippingRate[];
  disclaimer: string;
}

export interface LandedCostResult {
  breakdown: LandedCostBreakdown | null;
  error: string | null;
}

/**
 * Section 3's core feature: a complete pre-purchase cost estimate —
 * product + domestic Japan shipping + Hanna's service fee +
 * international shipping + insurance + estimated Brazilian import
 * tax — converted to BRL, with the exchange rate shown, a low/high
 * range instead of false precision, and an explicit statement of which
 * numbers are confirmed vs. estimated.
 *
 * The tax portion is deliberately a RANGE, not a point estimate — real
 * customs valuation has enough variability (which exact rule row
 * applies, whether the destination state charges the "wildcard" ICMS
 * rate or something more specific, rounding) that presenting a single
 * number would be manufacturing precision the underlying data doesn't
 * support. Low = base import tax + ICMS on product value alone; High =
 * the same, but on product + shipping + insurance combined (some
 * jurisdictions/methods include freight in the customs value base,
 * some don't — the range covers both without guessing which applies to
 * a specific declaration).
 */
export async function calculateLandedCost(
  supabase: SupabaseClient,
  input: LandedCostInput
): Promise<LandedCostResult> {
  if (!input.productPriceJpy || input.productPriceJpy <= 0) {
    return { breakdown: null, error: "productPriceJpy is required and must be positive" };
  }

  const domesticShippingJpy = input.domesticShippingJpy ?? 0;
  const serviceFeeJpy = input.serviceFeeJpy ?? 0;
  const insuranceJpy = input.insuranceJpy ?? 0;
  const intlShippingJpy = input.estimatedIntlShippingJpy ?? 0;

  // Only the destination_state filter runs in the query itself — the
  // exact pattern already proven before this module. Ranking by
  // carrier_type match happens client-side below rather than chaining
  // a second .or() call: this codebase has no existing precedent for
  // how supabase-js combines multiple chained .or() calls (AND-ed
  // together, as intended, or silently overwriting the first), and
  // given every quotation platform-wide depends on this query
  // resolving correctly, that's not a risk worth taking on an
  // unverified assumption.
  const { data: candidateRules } = await supabase
    .from("landed_cost_rules")
    .select("*")
    .eq("active", true)
    .eq("shipment_type", "PERSONAL")
    .or(`destination_state.eq.${input.destinationState ?? "__none__"},destination_state.is.null`)
    .lte("effective_date", new Date().toISOString().slice(0, 10))
    .order("destination_state", { ascending: true, nullsFirst: false })
    .order("effective_date", { ascending: false });

  const eligible = (candidateRules ?? []).filter((r) => r.carrier_type === null || r.carrier_type === input.carrierType);
  // Prefer a carrier-specific match over a wildcard one, matching
  // destination_state's own existing specific-beats-wildcard
  // preference (already ordered above).
  const rule = eligible.find((r) => r.carrier_type === input.carrierType) ?? eligible.find((r) => r.carrier_type === null) ?? null;

  if (!rule) {
    return { breakdown: null, error: "No landed-cost tax rule configured — an admin needs to add one" };
  }

  const fx = await getJpyToBrlRate();

  const productJpy = input.productPriceJpy;
  const subtotalJpy = productJpy + domesticShippingJpy + serviceFeeJpy + intlShippingJpy + insuranceJpy;
  const subtotalBrl = subtotalJpy * fx.rate;

  const productBrl = productJpy * fx.rate;
  const shippingInsuranceBrl = (domesticShippingJpy + serviceFeeJpy + intlShippingJpy + insuranceJpy) * fx.rate;

  const taxRateCombined = (rule.import_tax_percent + rule.icms_percent) / 100;
  const estimatedTaxLowBrl = productBrl * taxRateCombined;
  const estimatedTaxHighBrl = (productBrl + shippingInsuranceBrl) * taxRateCombined;

  let shippingComparison: ShippingRate[] = [];
  if (input.weightG) {
    try {
      shippingComparison = await getShippingOptions(supabase, input.destinationCountry, input.weightG);
    } catch {
      shippingComparison = [];
    }
  }

  const disclaimer = `Calculated using Hanna Japan Brazil Import Rules version ${rule.rule_version}${
    rule.needs_verification ? " (UNVERIFIED — pending review against current official rules)" : ""
  }. Customs authorities determine the final amount; this is an estimate, not a guarantee.${
    rule.customs_value_basis ? ` Customs value basis assumed: ${rule.customs_value_basis}.` : ""
  }`;

  return {
    breakdown: {
      productPriceJpy: productJpy,
      domesticShippingJpy,
      serviceFeeJpy,
      intlShippingJpy,
      intlShippingIsConfirmed: input.intlShippingIsConfirmed ?? false,
      insuranceJpy,
      subtotalJpy,
      exchangeRate: fx.rate,
      exchangeRateSource: fx.source,
      subtotalBrl,
      estimatedTaxLowBrl,
      estimatedTaxHighBrl,
      totalLowBrl: subtotalBrl + estimatedTaxLowBrl,
      totalHighBrl: subtotalBrl + estimatedTaxHighBrl,
      ruleVersion: rule.rule_version,
      ruleNeedsVerification: rule.needs_verification,
      carrierType: rule.carrier_type,
      currencyRateBasis: rule.currency_rate_basis,
      customsValueBasis: rule.customs_value_basis,
      shippingComparison,
      disclaimer,
    },
    error: null,
  };
}
