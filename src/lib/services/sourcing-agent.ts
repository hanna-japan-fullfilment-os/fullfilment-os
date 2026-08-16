import type { SupabaseClient } from "@supabase/supabase-js";
import type { ServiceResult } from "./packages";
import { askConcierge, enrichSuggestionsWithLandedCost, type ConciergeSuggestion } from "@/lib/concierge";
import { notifyCustomer } from "@/lib/notify";

export type SourcingRequestStatus = "ACTIVE" | "PAUSED" | "FULFILLED" | "CANCELLED";

export interface SourcingRequest {
  id: string;
  customer_id: string;
  description: string;
  max_price_brl: number | null;
  condition_requirement: string | null;
  status: SourcingRequestStatus;
  auto_approval_enabled: boolean;
  auto_approval_budget_brl: number | null;
  last_checked_at: string | null;
  created_at: string;
}

export interface SourcingRequestFinding {
  id: string;
  sourcing_request_id: string;
  summary: string;
  suggestions: ConciergeSuggestion[];
  notified: boolean;
  found_at: string;
}

export interface SourcingRequestInput {
  description: string;
  maxPriceBrl?: number;
  conditionRequirement?: string;
  autoApprovalEnabled?: boolean;
  autoApprovalBudgetBrl?: number;
}

export async function createSourcingRequest(
  supabase: SupabaseClient,
  customerId: string,
  input: SourcingRequestInput
): Promise<ServiceResult<{ id: string }>> {
  if (!input.description.trim()) {
    return { data: null, error: "Describe what you're looking for" };
  }

  const { data, error } = await supabase
    .from("sourcing_requests")
    .insert({
      customer_id: customerId,
      description: input.description,
      max_price_brl: input.maxPriceBrl ?? null,
      condition_requirement: input.conditionRequirement || null,
      auto_approval_enabled: input.autoApprovalEnabled ?? false,
      auto_approval_budget_brl: input.autoApprovalEnabled ? (input.autoApprovalBudgetBrl ?? null) : null,
    })
    .select("id")
    .single();

  return { data, error: error?.message ?? null };
}

export async function listMySourcingRequests(
  supabase: SupabaseClient,
  customerId: string
): Promise<SourcingRequest[]> {
  const { data } = await supabase
    .from("sourcing_requests")
    .select("*")
    .eq("customer_id", customerId)
    .order("created_at", { ascending: false })
    .returns<SourcingRequest[]>();

  return data ?? [];
}

export async function getFindingsForRequest(
  supabase: SupabaseClient,
  sourcingRequestId: string
): Promise<SourcingRequestFinding[]> {
  const { data } = await supabase
    .from("sourcing_request_findings")
    .select("*")
    .eq("sourcing_request_id", sourcingRequestId)
    .order("found_at", { ascending: false })
    .returns<SourcingRequestFinding[]>();

  return data ?? [];
}

export async function updateSourcingRequestStatus(
  supabase: SupabaseClient,
  requestId: string,
  status: SourcingRequestStatus
): Promise<ServiceResult<null>> {
  const { error } = await supabase.from("sourcing_requests").update({ status }).eq("id", requestId);
  return { data: null, error: error?.message ?? null };
}

/**
 * Section 27's "the agent continuously checks authorized sources and
 * sends qualified results" — a real scheduled job (called from
 * /api/cron/check-sourcing-requests, same Vercel Cron pattern as
 * Module 19's tracking sync), not a fabricated "always watching"
 * claim. Composes three already-tested systems rather than building a
 * fourth: the AI concierge's real web search (Module 26/34),
 * landed-cost enrichment for filtering against the customer's own
 * max_price_brl (Module 34, reusing the exact same function the
 * concierge chat already uses), and the existing email/WhatsApp
 * notification fan-out (Module 21).
 *
 * Deliberately never purchases anything, even when
 * auto_approval_enabled is true — that flag is recorded and shown to
 * staff, but auto-executing a real purchase without human
 * confirmation is the same compliance boundary Module 43 already drew
 * for its wallet auto-approval limit, and this function respects it
 * identically.
 */
export async function checkSourcingRequests(
  supabase: SupabaseClient
): Promise<{ checked: number; findingsRecorded: number; errors: string[] }> {
  const { data: requests } = await supabase
    .from("sourcing_requests")
    .select("*, profiles(email, phone, full_name, country, state_province)")
    .eq("status", "ACTIVE")
    .returns<(SourcingRequest & { profiles: { email: string; phone: string | null; full_name: string; country: string | null; state_province: string | null } | null })[]>();

  const errors: string[] = [];
  let findingsRecorded = 0;

  for (const request of requests ?? []) {
    try {
      const conciergeResult = await askConcierge(request.description, []);

      if (conciergeResult.error && !conciergeResult.reply) {
        errors.push(`${request.id}: ${conciergeResult.error}`);
        continue;
      }

      let suggestions = conciergeResult.suggestions;
      if (suggestions.length > 0 && request.profiles?.country) {
        suggestions = await enrichSuggestionsWithLandedCost(
          supabase,
          suggestions,
          request.profiles.country,
          request.profiles.state_province || undefined
        );
      }

      const qualifying = request.max_price_brl
        ? suggestions.filter((s) => s.estimatedFinalCostBrlHigh === null || s.estimatedFinalCostBrlHigh <= request.max_price_brl!)
        : suggestions;

      if (qualifying.length > 0) {
        const { error: insertError } = await supabase.from("sourcing_request_findings").insert({
          sourcing_request_id: request.id,
          summary: conciergeResult.reply ?? "Found matching results",
          suggestions: qualifying,
        });

        if (!insertError) {
          findingsRecorded += 1;
          if (request.profiles) {
            await notifyCustomer(
              { email: request.profiles.email, phone: request.profiles.phone, fullName: request.profiles.full_name },
              "Hanna found something matching your sourcing request",
              `Hi ${request.profiles.full_name},\n\nYour sourcing request "${request.description}" has a new match:\n\n${conciergeResult.reply ?? ""}\n\nLog in to review and decide whether to request it.\n\n— Hanna Japan`
            );
          }
        }
      }

      await supabase.from("sourcing_requests").update({ last_checked_at: new Date().toISOString() }).eq("id", request.id);
    } catch (err) {
      errors.push(`${request.id}: ${err instanceof Error ? err.message : "Unknown error"}`);
    }
  }

  return { checked: requests?.length ?? 0, findingsRecorded, errors };
}
