import type { SupabaseClient } from "@supabase/supabase-js";
import { countElapsedBusinessDays, type SlaOperationType } from "./service-level-commitments";

export interface PerformanceGuaranteeCredit {
  id: string;
  operation_type: SlaOperationType;
  reference_id: string;
  customer_id: string;
  credit_amount_brl: number;
  business_days_elapsed: number;
  expected_business_days: number;
  created_at: string;
}

export async function listMyCredits(supabase: SupabaseClient, customerId: string): Promise<PerformanceGuaranteeCredit[]> {
  const { data } = await supabase
    .from("performance_guarantee_credits")
    .select("*")
    .eq("customer_id", customerId)
    .order("created_at", { ascending: false })
    .returns<PerformanceGuaranteeCredit[]>();

  return data ?? [];
}

interface CreditCandidate {
  operationType: SlaOperationType;
  referenceId: string;
  customerId: string;
  businessDaysElapsed: number;
  expectedBusinessDays: number;
}

/**
 * Real candidates for "Hanna missed its own processing commitment" —
 * reuses Module 82's own countElapsedBusinessDays directly rather
 * than reimplementing business-day math a second time (which would
 * risk silently diverging from the already-verified logic). Only the
 * three commitments genuinely measurable in this system (matching
 * Module 82's own honest scoping) are checked. A completed operation
 * qualifies if it finished after the commitment; a still-pending one
 * qualifies once it's already past the commitment, even before
 * completion — the document's own "misses its own processing
 * commitment" doesn't require waiting for completion to recognize a
 * miss that's already happened.
 */
export async function findCreditCandidates(supabase: SupabaseClient): Promise<CreditCandidate[]> {
  const candidates: CreditCandidate[] = [];
  const now = new Date();

  const { data: inspectionCommitment } = await supabase
    .from("service_level_commitments")
    .select("expected_business_days")
    .eq("operation_type", "DETAILED_INSPECTION")
    .single();

  const { data: packages } = await supabase
    .from("packages")
    .select("id, customer_id, created_at, package_inspections(performed_at, tier)")
    .returns<{ id: string; customer_id: string; created_at: string; package_inspections: { performed_at: string; tier: string }[] }[]>();

  if (inspectionCommitment) {
    for (const pkg of packages ?? []) {
      const detailedInspection = pkg.package_inspections.find((i) => i.tier === "DETAILED");
      const endTime = detailedInspection ? new Date(detailedInspection.performed_at) : now;
      const elapsed = countElapsedBusinessDays(new Date(pkg.created_at), endTime);
      if (elapsed > inspectionCommitment.expected_business_days) {
        candidates.push({
          operationType: "DETAILED_INSPECTION",
          referenceId: pkg.id,
          customerId: pkg.customer_id,
          businessDaysElapsed: elapsed,
          expectedBusinessDays: inspectionCommitment.expected_business_days,
        });
      }
    }
  }

  const { data: consolidationCommitment } = await supabase
    .from("service_level_commitments")
    .select("expected_business_days")
    .eq("operation_type", "CONSOLIDATION")
    .single();

  const { data: jobs } = await supabase
    .from("consolidation_jobs")
    .select("id, customer_id, created_at, packed_at")
    .returns<{ id: string; customer_id: string; created_at: string; packed_at: string | null }[]>();

  if (consolidationCommitment) {
    for (const job of jobs ?? []) {
      const endTime = job.packed_at ? new Date(job.packed_at) : now;
      const elapsed = countElapsedBusinessDays(new Date(job.created_at), endTime);
      if (elapsed > consolidationCommitment.expected_business_days) {
        candidates.push({
          operationType: "CONSOLIDATION",
          referenceId: job.id,
          customerId: job.customer_id,
          businessDaysElapsed: elapsed,
          expectedBusinessDays: consolidationCommitment.expected_business_days,
        });
      }
    }
  }

  const { data: claimCommitment } = await supabase
    .from("service_level_commitments")
    .select("expected_business_days")
    .eq("operation_type", "CLAIM_RESPONSE")
    .single();

  const { data: claims } = await supabase
    .from("claims")
    .select("id, customer_id, created_at, claim_communications(communicated_at)")
    .returns<{ id: string; customer_id: string; created_at: string; claim_communications: { communicated_at: string }[] }[]>();

  if (claimCommitment) {
    for (const claim of claims ?? []) {
      const sortedComms = [...claim.claim_communications].sort((a, b) => a.communicated_at.localeCompare(b.communicated_at));
      const endTime = sortedComms[0] ? new Date(sortedComms[0].communicated_at) : now;
      const elapsed = countElapsedBusinessDays(new Date(claim.created_at), endTime);
      if (elapsed > claimCommitment.expected_business_days) {
        candidates.push({
          operationType: "CLAIM_RESPONSE",
          referenceId: claim.id,
          customerId: claim.customer_id,
          businessDaysElapsed: elapsed,
          expectedBusinessDays: claimCommitment.expected_business_days,
        });
      }
    }
  }

  return candidates;
}

/**
 * Issues a real credit for each candidate, skipping any
 * (operation_type, reference_id) pair already credited — enforced at
 * the database level by a unique constraint, not just checked here.
 * Real wallet crediting composes Module 43's wallet_transactions,
 * using the honest PERFORMANCE_GUARANTEE_CREDIT type rather than
 * mislabeling this as a promotional gesture.
 */
export async function issueCreditsFromCandidates(supabase: SupabaseClient, candidates: CreditCandidate[]): Promise<number> {
  let issued = 0;

  const { data: settings } = await supabase.from("performance_guarantee_settings").select("*").returns<{ operation_type: SlaOperationType; credit_amount_brl: number }[]>();
  const amountByType = new Map((settings ?? []).map((s) => [s.operation_type, s.credit_amount_brl]));

  for (const c of candidates) {
    const amount = amountByType.get(c.operationType);
    if (!amount) continue;

    const { data: credit, error } = await supabase
      .from("performance_guarantee_credits")
      .insert({
        operation_type: c.operationType,
        reference_id: c.referenceId,
        customer_id: c.customerId,
        credit_amount_brl: amount,
        business_days_elapsed: c.businessDaysElapsed,
        expected_business_days: c.expectedBusinessDays,
      })
      .select("id")
      .single();

    // A unique-constraint violation means this operation was already
    // credited (likely a prior run) — a real, expected outcome to
    // skip silently, not an error to surface.
    if (error || !credit) continue;

    const referenceType = c.operationType === "DETAILED_INSPECTION" ? "PACKAGE" : c.operationType === "CLAIM_RESPONSE" ? "CLAIM" : "CONSOLIDATION_JOB";

    const { error: walletError } = await supabase.from("wallet_transactions").insert({
      customer_id: c.customerId,
      transaction_type: "PERFORMANCE_GUARANTEE_CREDIT",
      amount_brl: amount,
      reference_type: referenceType,
      reference_id: c.referenceId,
      notes: `Hanna missed its own processing commitment (${c.businessDaysElapsed} business days elapsed, ${c.expectedBusinessDays} expected) — credited automatically.`,
    });

    if (!walletError) issued += 1;
  }

  return issued;
}
