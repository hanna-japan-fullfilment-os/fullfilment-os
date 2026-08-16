import type { SupabaseClient } from "@supabase/supabase-js";
import type { ServiceResult } from "./packages";
import type { LedgerReferenceType } from "./financial-ledger";

export type HandoffTriggerSource = "WHATSAPP" | "MANUAL" | "CLAIM" | "DELAY";
export type HandoffStatus = "OPEN" | "IN_PROGRESS" | "RESOLVED";

export interface SupportHandoff {
  id: string;
  customer_id: string;
  trigger_source: HandoffTriggerSource;
  reference_type: LedgerReferenceType | null;
  reference_id: string | null;
  detected_issue: string;
  customer_preferred_resolution: string | null;
  status: HandoffStatus;
  assigned_to: string | null;
  created_at: string;
}

export async function createHandoff(
  supabase: SupabaseClient,
  input: {
    customerId: string;
    triggerSource: HandoffTriggerSource;
    detectedIssue: string;
    referenceType?: LedgerReferenceType;
    referenceId?: string;
    customerPreferredResolution?: string;
  }
): Promise<ServiceResult<{ id: string }>> {
  const { data, error } = await supabase
    .from("support_handoffs")
    .insert({
      customer_id: input.customerId,
      trigger_source: input.triggerSource,
      detected_issue: input.detectedIssue,
      reference_type: input.referenceType || null,
      reference_id: input.referenceId || null,
      customer_preferred_resolution: input.customerPreferredResolution || null,
    })
    .select("id")
    .single();

  return { data, error: error?.message ?? null };
}

export async function listOpenHandoffs(supabase: SupabaseClient): Promise<(SupportHandoff & { customerName: string })[]> {
  const { data } = await supabase
    .from("support_handoffs")
    .select("*, profiles(full_name)")
    .neq("status", "RESOLVED")
    .order("created_at", { ascending: true })
    .returns<(SupportHandoff & { profiles: { full_name: string } | null })[]>();

  return (data ?? []).map((h) => {
    const { profiles, ...rest } = h;
    return { ...rest, customerName: profiles?.full_name ?? "Unknown" };
  });
}

const SUGGESTED_ACTIONS: Record<HandoffTriggerSource, string[]> = {
  WHATSAPP: ["Review the WhatsApp conversation history below", "Reply directly via the WhatsApp conversation view"],
  DELAY: ["Check the overdue-items queue for this customer", "Consider writing a delay notice (Module 54) if not already sent"],
  CLAIM: ["Review the claim's evidence and status", "Consider next steps in the claims queue"],
  MANUAL: ["Review the context below and respond directly"],
};

export interface HandoffContext {
  handoff: SupportHandoff | null;
  customer: { fullName: string; email: string; phone: string | null; country: string | null } | null;
  orderHistory: { description: string; status: string; createdAt: string }[];
  currentPackages: { merchant: string | null; status: string; storageFreeUntil: string | null }[];
  previousMessages: { direction: string; content: string | null; createdAt: string }[];
  upcomingDeadlines: { label: string; date: string }[];
  suggestedActions: string[];
}

/**
 * Section 38's context assembly — "customers should not need to
 * explain everything again." Deliberately composes from real,
 * already-existing data across this codebase (personal_shopping_requests,
 * packages, whatsapp_messages, quotations) rather than duplicating any
 * of it into a snapshot that could go stale between when the handoff
 * was created and when a human actually opens it.
 *
 * suggestedActions is simple, honest rule-based mapping from the
 * trigger source — not AI-generated advice this build has no way to
 * back up. "Order history," "current package," and "previous
 * messages" are all genuinely real reads, not placeholders.
 */
export async function getHandoffContext(supabase: SupabaseClient, handoffId: string): Promise<HandoffContext> {
  const { data: handoff } = await supabase.from("support_handoffs").select("*").eq("id", handoffId).single<SupportHandoff>();

  if (!handoff) {
    return { handoff: null, customer: null, orderHistory: [], currentPackages: [], previousMessages: [], upcomingDeadlines: [], suggestedActions: [] };
  }

  const [{ data: profile }, { data: requests }, { data: packages }, { data: messages }, { data: pendingQuotations }] = await Promise.all([
    supabase.from("profiles").select("full_name, email, phone, country").eq("id", handoff.customer_id).single(),
    supabase
      .from("personal_shopping_requests")
      .select("description, status, created_at")
      .eq("customer_id", handoff.customer_id)
      .order("created_at", { ascending: false })
      .limit(10),
    supabase
      .from("packages")
      .select("merchant, status, storage_free_until")
      .eq("customer_id", handoff.customer_id)
      .neq("status", "SHIPPED"),
    supabase
      .from("whatsapp_messages")
      .select("direction, content, created_at")
      .eq("customer_id", handoff.customer_id)
      .order("created_at", { ascending: false })
      .limit(10),
    supabase
      .from("personal_shopping_requests")
      .select("quotations(expires_at, approved_at)")
      .eq("customer_id", handoff.customer_id)
      .returns<{ quotations: { expires_at: string; approved_at: string | null }[] }[]>(),
  ]);

  const upcomingDeadlines: { label: string; date: string }[] = [];
  for (const pkg of packages ?? []) {
    if (pkg.storage_free_until) upcomingDeadlines.push({ label: `Free storage ends (${pkg.merchant ?? "package"})`, date: pkg.storage_free_until });
  }
  for (const req of pendingQuotations ?? []) {
    for (const q of req.quotations) {
      if (!q.approved_at) upcomingDeadlines.push({ label: "Quotation expires", date: q.expires_at });
    }
  }

  return {
    handoff,
    customer: profile ? { fullName: profile.full_name, email: profile.email, phone: profile.phone, country: profile.country } : null,
    orderHistory: (requests ?? []).map((r) => ({ description: r.description, status: r.status, createdAt: r.created_at })),
    currentPackages: (packages ?? []).map((p) => ({ merchant: p.merchant, status: p.status, storageFreeUntil: p.storage_free_until })),
    previousMessages: (messages ?? []).map((m) => ({ direction: m.direction, content: m.content, createdAt: m.created_at })).reverse(),
    upcomingDeadlines,
    suggestedActions: SUGGESTED_ACTIONS[handoff.trigger_source] ?? [],
  };
}

export async function resolveHandoff(supabase: SupabaseClient, handoffId: string): Promise<ServiceResult<null>> {
  const { error } = await supabase
    .from("support_handoffs")
    .update({ status: "RESOLVED", resolved_at: new Date().toISOString() })
    .eq("id", handoffId);

  return { data: null, error: error?.message ?? null };
}
