import type { SupabaseClient } from "@supabase/supabase-js";
import type { ShippingCarrier } from "@/lib/types";

export interface StageDurationSample {
  preShipDays: number;
  transitDays: number;
}

/**
 * Section 34's delivery promise engine. "The engine becomes more
 * accurate as Hanna collects operational history" — built on real
 * historical timestamps already in the schema (packages.created_at,
 * shipments.shipped_at/delivered_at, via the real
 * consolidation_job_packages junction table), not a fabricated
 * probability. The source document lists eight granular stages
 * (seller handling, Japanese domestic delivery, warehouse processing,
 * inspection time, consolidation time, carrier transit, customs
 * variability, Brazilian domestic delivery) — this build honestly
 * tracks three combined stages instead, since finer-grained event
 * timestamps distinguishing e.g. "seller handling" from "Japanese
 * domestic delivery" within the pre-warehouse period aren't captured
 * anywhere in this schema: pre-ship (package registration through
 * shipping), and transit (shipped through delivered).
 */
export async function getHistoricalStageDurations(
  supabase: SupabaseClient,
  carrier?: ShippingCarrier
): Promise<StageDurationSample[]> {
  let query = supabase
    .from("shipments")
    .select("shipped_at, delivered_at, consolidation_job_id")
    .not("shipped_at", "is", null)
    .not("delivered_at", "is", null);

  if (carrier) query = query.eq("carrier", carrier);

  const { data: shipments } = await query.returns<{ shipped_at: string; delivered_at: string; consolidation_job_id: string }[]>();
  if (!shipments || shipments.length === 0) return [];

  const samples: StageDurationSample[] = [];

  for (const s of shipments) {
    const { data: linkedPackages } = await supabase
      .from("consolidation_job_packages")
      .select("packages(created_at)")
      .eq("job_id", s.consolidation_job_id)
      .returns<{ packages: { created_at: string } | null }[]>();

    const registeredDates = (linkedPackages ?? [])
      .map((p) => p.packages?.created_at)
      .filter((d): d is string => Boolean(d));

    if (registeredDates.length === 0) continue;

    const earliestRegistered = new Date(Math.min(...registeredDates.map((d) => new Date(d).getTime())));
    const shippedAt = new Date(s.shipped_at);
    const deliveredAt = new Date(s.delivered_at);

    const preShipDays = (shippedAt.getTime() - earliestRegistered.getTime()) / (1000 * 60 * 60 * 24);
    const transitDays = (deliveredAt.getTime() - shippedAt.getTime()) / (1000 * 60 * 60 * 24);

    if (preShipDays >= 0 && transitDays >= 0) {
      samples.push({ preShipDays, transitDays });
    }
  }

  return samples;
}

function percentile(values: number[], p: number): number {
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.ceil((p / 100) * sorted.length) - 1;
  return sorted[Math.max(0, Math.min(index, sorted.length - 1))];
}

export interface DeliveryProbabilityEstimate {
  hasEnoughHistory: boolean;
  sampleSize: number;
  probabilities: { probabilityPercent: number; estimatedDate: string }[] | null;
  fallbackRangeDays: { min: number; max: number } | null;
  note: string;
}

const MINIMUM_SAMPLES_FOR_PROBABILITY = 5;

/**
 * Projects from the shipment's current real status. If already
 * shipped, only transit-stage history applies; if not shipped yet,
 * both stages apply. Falls back honestly to the carrier's stated
 * estimated_days_min/max (Module 9) — labeled as a stated estimate,
 * not a probability — when there isn't yet enough real history
 * (fewer than 5 completed shipments) to compute a meaningful
 * percentile.
 */
export async function estimateDeliveryProbability(
  supabase: SupabaseClient,
  params: { carrier: ShippingCarrier; alreadyShippedAt: string | null; weightG: number; destinationCountry: string }
): Promise<DeliveryProbabilityEstimate> {
  const samples = await getHistoricalStageDurations(supabase, params.carrier);

  if (samples.length < MINIMUM_SAMPLES_FOR_PROBABILITY) {
    const { data: rate } = await supabase
      .from("shipping_rates")
      .select("estimated_days_min, estimated_days_max")
      .eq("carrier", params.carrier)
      .ilike("destination_country", params.destinationCountry)
      .lte("weight_min_g", params.weightG)
      .gte("weight_max_g", params.weightG)
      .maybeSingle();

    return {
      hasEnoughHistory: false,
      sampleSize: samples.length,
      probabilities: null,
      fallbackRangeDays: rate ? { min: rate.estimated_days_min, max: rate.estimated_days_max } : null,
      note: `Not enough completed-delivery history yet (${samples.length} of ${MINIMUM_SAMPLES_FOR_PROBABILITY} needed) for a real probability estimate — showing the carrier's stated range instead. This becomes a genuine probability once Hanna has more operational history.`,
    };
  }

  const startPoint = params.alreadyShippedAt ? new Date(params.alreadyShippedAt) : new Date();
  const relevantDays = params.alreadyShippedAt ? samples.map((s) => s.transitDays) : samples.map((s) => s.preShipDays + s.transitDays);

  const probabilities = [65, 88].map((p) => {
    const days = percentile(relevantDays, p);
    const date = new Date(startPoint);
    date.setDate(date.getDate() + Math.ceil(days));
    return { probabilityPercent: p, estimatedDate: date.toISOString().slice(0, 10) };
  });

  return {
    hasEnoughHistory: true,
    sampleSize: samples.length,
    probabilities,
    fallbackRangeDays: null,
    note: `Based on ${samples.length} completed deliveries with this carrier.`,
  };
}
