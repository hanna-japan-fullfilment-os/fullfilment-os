import type { SupabaseClient } from "@supabase/supabase-js";
import type { ServiceResult } from "./packages";

export type ClaimType =
  | "INCORRECT_ITEM"
  | "DAMAGED_PRODUCT"
  | "MISSING_ACCESSORY"
  | "SELLER_CANCELLATION"
  | "MARKETPLACE_DISPUTE"
  | "RETURN_TO_SELLER"
  | "INTERNATIONAL_SHIPPING_CLAIM"
  | "LOST_PACKAGE"
  | "CUSTOMS_DOCUMENTATION_PROBLEM";

export type ClaimStatus =
  | "OPEN"
  | "EVIDENCE_NEEDED"
  | "UNDER_REVIEW"
  | "AWAITING_THIRD_PARTY"
  | "RESOLVED"
  | "REJECTED"
  | "CLOSED";
export type ClaimRefundStatus = "NOT_APPLICABLE" | "PENDING" | "APPROVED" | "PAID" | "DENIED";
export type ClaimResponsibleParty = "HANNA" | "SELLER" | "CARRIER" | "CUSTOMER";

export interface Claim {
  id: string;
  customer_id: string;
  package_id: string | null;
  shipment_id: string | null;
  claim_type: ClaimType;
  status: ClaimStatus;
  description: string;
  requested_resolution: string | null;
  deadline: string | null;
  fee_jpy: number;
  refund_amount_jpy: number | null;
  refund_status: ClaimRefundStatus;
  resolution_notes: string | null;
  assigned_to: string | null;
  responsible_party: ClaimResponsibleParty | null;
  expected_response_date: string | null;
  created_at: string;
  updated_at: string;
  resolved_at: string | null;
}

export interface ClaimEvidence {
  id: string;
  claim_id: string;
  uploaded_by: string | null;
  file_url: string;
  file_type: string | null;
  description: string | null;
  created_at: string;
}

export interface ClaimEvent {
  id: string;
  claim_id: string;
  actor_id: string | null;
  action: string;
  notes: string | null;
  created_at: string;
}

export interface CreateClaimInput {
  claimType: ClaimType;
  description: string;
  requestedResolution?: string;
  packageId?: string;
  shipmentId?: string;
}

export async function createClaim(
  supabase: SupabaseClient,
  customerId: string,
  input: CreateClaimInput
): Promise<ServiceResult<Claim>> {
  if (!input.description.trim()) {
    return { data: null, error: "Describe the problem" };
  }

  const { data, error } = await supabase
    .from("claims")
    .insert({
      customer_id: customerId,
      claim_type: input.claimType,
      description: input.description,
      requested_resolution: input.requestedResolution || null,
      package_id: input.packageId || null,
      shipment_id: input.shipmentId || null,
    })
    .select()
    .single<Claim>();

  return { data, error: error?.message ?? null };
}

export async function listMyClaims(supabase: SupabaseClient, customerId: string): Promise<ServiceResult<Claim[]>> {
  const { data, error } = await supabase
    .from("claims")
    .select("*")
    .eq("customer_id", customerId)
    .order("created_at", { ascending: false })
    .returns<Claim[]>();

  return { data: data ?? [], error: error?.message ?? null };
}

export async function getClaimDetail(
  supabase: SupabaseClient,
  claimId: string
): Promise<{ claim: Claim | null; evidence: ClaimEvidence[]; events: ClaimEvent[] }> {
  const [{ data: claim }, { data: evidence }, { data: events }] = await Promise.all([
    supabase.from("claims").select("*").eq("id", claimId).single<Claim>(),
    supabase
      .from("claim_evidence")
      .select("*")
      .eq("claim_id", claimId)
      .order("created_at", { ascending: false })
      .returns<ClaimEvidence[]>(),
    supabase
      .from("claim_events")
      .select("*")
      .eq("claim_id", claimId)
      .order("created_at", { ascending: true })
      .returns<ClaimEvent[]>(),
  ]);

  return { claim: claim ?? null, evidence: evidence ?? [], events: events ?? [] };
}

export async function addEvidence(
  supabase: SupabaseClient,
  claimId: string,
  uploadedBy: string,
  fileUrl: string,
  fileType?: string,
  description?: string
): Promise<ServiceResult<null>> {
  const { error } = await supabase.from("claim_evidence").insert({
    claim_id: claimId,
    uploaded_by: uploadedBy,
    file_url: fileUrl,
    file_type: fileType || null,
    description: description || null,
  });

  return { data: null, error: error?.message ?? null };
}

// --- Staff side ---

export interface ClaimForStaff extends Claim {
  profiles: { full_name: string; email: string } | null;
}

export async function listClaimsForStaff(supabase: SupabaseClient): Promise<ServiceResult<ClaimForStaff[]>> {
  const { data, error } = await supabase
    .from("claims")
    .select("*, profiles(full_name, email)")
    .order("created_at", { ascending: false })
    .returns<ClaimForStaff[]>();

  return { data: data ?? [], error: error?.message ?? null };
}

export interface UpdateClaimInput {
  status?: ClaimStatus;
  deadline?: string;
  feeJpy?: number;
  refundAmountJpy?: number;
  refundStatus?: ClaimRefundStatus;
  resolutionNotes?: string;
  assignedTo?: string;
  responsibleParty?: ClaimResponsibleParty;
  expectedResponseDate?: string;
}

/**
 * Relies on the broad "claims: staff update all" RLS policy
 * (is_staff()), not a narrow customer-scoped policy — see migration
 * 0044's header comment for why that's a deliberate choice, learned
 * from a real bug in Module 24.
 */
export async function updateClaim(
  supabase: SupabaseClient,
  claimId: string,
  input: UpdateClaimInput
): Promise<ServiceResult<null>> {
  const update: Record<string, unknown> = {};
  if (input.status !== undefined) update.status = input.status;
  if (input.deadline !== undefined) update.deadline = input.deadline;
  if (input.feeJpy !== undefined) update.fee_jpy = input.feeJpy;
  if (input.refundAmountJpy !== undefined) update.refund_amount_jpy = input.refundAmountJpy;
  if (input.refundStatus !== undefined) update.refund_status = input.refundStatus;
  if (input.resolutionNotes !== undefined) update.resolution_notes = input.resolutionNotes;
  if (input.assignedTo !== undefined) update.assigned_to = input.assignedTo;
  if (input.responsibleParty !== undefined) update.responsible_party = input.responsibleParty;
  if (input.expectedResponseDate !== undefined) update.expected_response_date = input.expectedResponseDate;

  const { error } = await supabase.from("claims").update(update).eq("id", claimId);
  return { data: null, error: error?.message ?? null };
}

/**
 * Manual addition to the "actions taken" timeline — e.g. "contacted
 * seller today" — alongside the automatic CLAIM_OPENED/STATUS_CHANGED
 * entries the database logs on its own (migration 0045).
 */
export async function addClaimEvent(
  supabase: SupabaseClient,
  claimId: string,
  actorId: string,
  action: string,
  notes?: string
): Promise<ServiceResult<null>> {
  const { error } = await supabase.from("claim_events").insert({
    claim_id: claimId,
    actor_id: actorId,
    action,
    notes: notes || null,
  });

  return { data: null, error: error?.message ?? null };
}

// --- Module 60: Claims Command Center additions ---

export interface EvidenceRequirement {
  id: string;
  claim_type: ClaimType;
  evidence_description: string;
}

/**
 * Section 41's "evidence checklist" — informational, not an
 * auto-matched progress indicator. claim_evidence's own description
 * field is free text with no structured category, so there's no
 * reliable way to programmatically confirm an item's been satisfied
 * without risking a false claim. This surfaces what's needed;
 * whether it's actually been provided stays a human judgment.
 */
export async function getEvidenceRequirements(supabase: SupabaseClient, claimType: ClaimType): Promise<EvidenceRequirement[]> {
  const { data } = await supabase
    .from("claim_type_evidence_requirements")
    .select("*")
    .eq("claim_type", claimType)
    .returns<EvidenceRequirement[]>();

  return data ?? [];
}

export interface ClaimCommunication {
  id: string;
  claim_id: string;
  direction: "SENT" | "RECEIVED";
  party: "SELLER" | "CARRIER";
  content: string;
  communicated_at: string;
  logged_by: string;
}

export async function listCommunications(supabase: SupabaseClient, claimId: string): Promise<ClaimCommunication[]> {
  const { data } = await supabase
    .from("claim_communications")
    .select("*")
    .eq("claim_id", claimId)
    .order("communicated_at", { ascending: true })
    .returns<ClaimCommunication[]>();

  return data ?? [];
}

export async function logCommunication(
  supabase: SupabaseClient,
  claimId: string,
  loggedBy: string,
  input: { direction: "SENT" | "RECEIVED"; party: "SELLER" | "CARRIER"; content: string }
): Promise<ServiceResult<null>> {
  const { error } = await supabase.from("claim_communications").insert({
    claim_id: claimId,
    direction: input.direction,
    party: input.party,
    content: input.content,
    logged_by: loggedBy,
  });

  return { data: null, error: error?.message ?? null };
}
