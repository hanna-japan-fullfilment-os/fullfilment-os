import type { SupabaseClient } from "@supabase/supabase-js";

export type SlaOperationType = "PACKAGE_REGISTRATION" | "STANDARD_PHOTOS" | "DETAILED_INSPECTION" | "CONSOLIDATION" | "CLAIM_RESPONSE";
export type SlaStatus = "ON_TRACK" | "AT_RISK" | "MISSED" | "COMPLETED_ON_TIME" | "COMPLETED_LATE";

export interface ServiceLevelCommitment {
  operation_type: SlaOperationType;
  expected_business_days: number;
  description: string;
}

export async function listCommitments(supabase: SupabaseClient): Promise<ServiceLevelCommitment[]> {
  const { data } = await supabase.from("service_level_commitments").select("*").order("operation_type").returns<ServiceLevelCommitment[]>();
  return data ?? [];
}

/**
 * Counts real elapsed business days between two real timestamps,
 * excluding weekends. Deliberately does not account for Japanese or
 * Brazilian public holidays — no holiday calendar exists anywhere in
 * this build, and approximating one would be a bigger, separate
 * feature. Stated as a real, honest limitation rather than silently
 * treated as exact.
 */
export function countElapsedBusinessDays(start: Date, end: Date): number {
  if (end <= start) return 0;

  let businessDays = 0;
  const cursor = new Date(start);
  cursor.setHours(0, 0, 0, 0);
  const endDay = new Date(end);
  endDay.setHours(0, 0, 0, 0);

  while (cursor < endDay) {
    cursor.setDate(cursor.getDate() + 1);
    const dayOfWeek = cursor.getDay();
    if (dayOfWeek !== 0 && dayOfWeek !== 6) businessDays += 1;
  }

  return businessDays;
}

/**
 * The document's own principle: "customers should see when an
 * operation is inside or outside the expected time." A completed
 * operation compares its real elapsed business days against the
 * commitment; an in-progress operation compares elapsed-so-far, with
 * AT_RISK for anything within one business day of the deadline —
 * giving a customer visibility before it actually misses, not just
 * after.
 */
export function computeSlaStatus(
  startedAt: string,
  expectedBusinessDays: number,
  completedAt?: string | null,
  now: Date = new Date()
): SlaStatus {
  const start = new Date(startedAt);

  if (completedAt) {
    const elapsed = countElapsedBusinessDays(start, new Date(completedAt));
    return elapsed <= expectedBusinessDays ? "COMPLETED_ON_TIME" : "COMPLETED_LATE";
  }

  const elapsedSoFar = countElapsedBusinessDays(start, now);
  if (elapsedSoFar > expectedBusinessDays) return "MISSED";
  if (elapsedSoFar === expectedBusinessDays) return "AT_RISK";
  return "ON_TRACK";
}

export interface SlaResult {
  operationType: SlaOperationType;
  status: SlaStatus;
  expectedBusinessDays: number;
  startedAt: string;
  completedAt: string | null;
}

async function getCommitment(supabase: SupabaseClient, operationType: SlaOperationType): Promise<ServiceLevelCommitment | null> {
  const { data } = await supabase.from("service_level_commitments").select("*").eq("operation_type", operationType).maybeSingle<ServiceLevelCommitment>();
  return data ?? null;
}

/** Detailed inspection SLA: package arrival (created_at, the best available real timestamp) to the real inspection's performed_at. */
export async function getInspectionSla(supabase: SupabaseClient, packageId: string): Promise<SlaResult | null> {
  const [commitment, { data: pkg }, { data: inspection }] = await Promise.all([
    getCommitment(supabase, "DETAILED_INSPECTION"),
    supabase.from("packages").select("created_at").eq("id", packageId).single(),
    supabase.from("package_inspections").select("performed_at").eq("package_id", packageId).eq("tier", "DETAILED").order("performed_at", { ascending: false }).limit(1).maybeSingle(),
  ]);

  if (!commitment || !pkg) return null;

  return {
    operationType: "DETAILED_INSPECTION",
    status: computeSlaStatus(pkg.created_at, commitment.expected_business_days, inspection?.performed_at ?? null),
    expectedBusinessDays: commitment.expected_business_days,
    startedAt: pkg.created_at,
    completedAt: inspection?.performed_at ?? null,
  };
}

/** Consolidation SLA: real job created_at to the real packed_at. */
export async function getConsolidationSla(supabase: SupabaseClient, jobId: string): Promise<SlaResult | null> {
  const [commitment, { data: job }] = await Promise.all([
    getCommitment(supabase, "CONSOLIDATION"),
    supabase.from("consolidation_jobs").select("created_at, packed_at").eq("id", jobId).single(),
  ]);

  if (!commitment || !job) return null;

  return {
    operationType: "CONSOLIDATION",
    status: computeSlaStatus(job.created_at, commitment.expected_business_days, job.packed_at),
    expectedBusinessDays: commitment.expected_business_days,
    startedAt: job.created_at,
    completedAt: job.packed_at,
  };
}

/**
 * Claim response SLA: real claim created_at to the earliest real
 * claim_communications entry — a reasonable, honest proxy for "Hanna
 * responded," since this table logs any staff-side communication
 * about the claim, not a dedicated first-response-to-customer field.
 */
export async function getClaimResponseSla(supabase: SupabaseClient, claimId: string): Promise<SlaResult | null> {
  const [commitment, { data: claim }, { data: firstResponse }] = await Promise.all([
    getCommitment(supabase, "CLAIM_RESPONSE"),
    supabase.from("claims").select("created_at").eq("id", claimId).single(),
    supabase.from("claim_communications").select("communicated_at").eq("claim_id", claimId).order("communicated_at", { ascending: true }).limit(1).maybeSingle(),
  ]);

  if (!commitment || !claim) return null;

  return {
    operationType: "CLAIM_RESPONSE",
    status: computeSlaStatus(claim.created_at, commitment.expected_business_days, firstResponse?.communicated_at ?? null),
    expectedBusinessDays: commitment.expected_business_days,
    startedAt: claim.created_at,
    completedAt: firstResponse?.communicated_at ?? null,
  };
}
