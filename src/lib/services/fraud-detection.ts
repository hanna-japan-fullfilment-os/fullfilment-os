import type { SupabaseClient } from "@supabase/supabase-js";
import type { ServiceResult } from "./packages";

export type FraudRiskType =
  | "STOLEN_PAYMENT_METHOD" | "CHARGEBACK" | "ACCOUNT_TAKEOVER" | "RESHIPPING_FRAUD" | "COUNTERFEIT_DECLARATION"
  | "PROHIBITED_PRODUCT" | "SUSPICIOUS_HIGH_VALUE" | "MULTIPLE_ACCOUNTS" | "MISMATCHED_IDENTITY"
  | "ILLEGAL_UNDERVALUATION_REQUEST" | "SELLER_COLLUSION_PATTERN";
export type FraudReviewStatus = "OPEN" | "IN_REVIEW" | "CLEARED" | "CONFIRMED_ABUSE" | "ACCOUNT_ACTIONED";

export interface FraudReviewItem {
  id: string;
  risk_type: FraudRiskType;
  customer_id: string | null;
  reference_type: string | null;
  reference_id: string | null;
  risk_score: number;
  risk_signals: string[];
  description: string;
  owner_id: string | null;
  deadline: string | null;
  status: FraudReviewStatus;
  resolution_notes: string | null;
  created_at: string;
}

export interface CreateFlagInput {
  riskType: FraudRiskType;
  customerId?: string;
  referenceType?: string;
  referenceId?: string;
  riskScore: number;
  riskSignals: string[];
  description: string;
}

export async function createFlag(supabase: SupabaseClient, createdBy: string, input: CreateFlagInput): Promise<ServiceResult<{ id: string }>> {
  const { data, error } = await supabase
    .from("fraud_review_queue")
    .insert({
      risk_type: input.riskType,
      customer_id: input.customerId || null,
      reference_type: input.referenceType || null,
      reference_id: input.referenceId || null,
      risk_score: input.riskScore,
      risk_signals: input.riskSignals,
      description: input.description,
      created_by: createdBy,
    })
    .select("id")
    .single();

  return { data, error: error?.message ?? null };
}

export async function listOpenFlags(supabase: SupabaseClient): Promise<(FraudReviewItem & { customerName: string | null })[]> {
  const { data: flags } = await supabase
    .from("fraud_review_queue")
    .select("*")
    .in("status", ["OPEN", "IN_REVIEW"])
    .order("risk_score", { ascending: false })
    .returns<FraudReviewItem[]>();

  if (!flags || flags.length === 0) return [];

  const customerIds = [...new Set(flags.map((f) => f.customer_id).filter((id): id is string => Boolean(id)))];
  const { data: customers } = customerIds.length > 0 ? await supabase.from("profiles").select("id, full_name").in("id", customerIds) : { data: [] };
  const nameById = new Map((customers ?? []).map((c) => [c.id, c.full_name]));

  return flags.map((f) => ({ ...f, customerName: f.customer_id ? (nameById.get(f.customer_id) ?? null) : null }));
}

export async function resolveFlag(
  supabase: SupabaseClient,
  flagId: string,
  resolvedBy: string,
  resolutionNotes: string,
  status: "CLEARED" | "CONFIRMED_ABUSE" | "ACCOUNT_ACTIONED"
): Promise<ServiceResult<null>> {
  const { error } = await supabase
    .from("fraud_review_queue")
    .update({ status, resolution_notes: resolutionNotes, resolved_by: resolvedBy, resolved_at: new Date().toISOString() })
    .eq("id", flagId);

  return { data: null, error: error?.message ?? null };
}

export interface FraudCandidate {
  riskType: FraudRiskType;
  customerId: string;
  referenceType?: string;
  referenceId?: string;
  riskScore: number;
  riskSignals: string[];
  description: string;
}

/**
 * The three risk types this build has real, reliable signals for —
 * see the migration's own comment for exactly why the other eight
 * aren't attempted here. Each candidate is checked against an
 * existing open flag of the same type/customer before being surfaced,
 * matching Module 73's exact duplicate-prevention shape.
 */
export async function findFraudCandidates(supabase: SupabaseClient): Promise<FraudCandidate[]> {
  const candidates: FraudCandidate[] = [];

  // SUSPICIOUS_HIGH_VALUE — real spend in a rolling 24-hour window,
  // from financial_ledger_entries (Module 42), the same real ledger
  // every other financial feature in this build reads from. Filtered
  // to entry_type = 'PRODUCT_PAYMENT' and currency = 'BRL'
  // specifically — the ledger also holds REFUND and CREDIT entries,
  // which would distort a "spend" total if summed alongside real
  // purchases (a refund isn't additional spend), and holds entries in
  // multiple currencies, which would produce a meaningless mixed
  // total if not filtered. The document's own wording is "high-value
  // purchases," so PRODUCT_PAYMENT is the honest, direct match — not
  // every fee type that happens to move money.
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const { data: recentSpend } = await supabase
    .from("financial_ledger_entries")
    .select("customer_id, amount")
    .eq("entry_type", "PRODUCT_PAYMENT")
    .eq("currency", "BRL")
    .gte("created_at", since)
    .returns<{ customer_id: string; amount: number }[]>();

  const spendByCustomer = new Map<string, number>();
  for (const entry of recentSpend ?? []) {
    spendByCustomer.set(entry.customer_id, (spendByCustomer.get(entry.customer_id) ?? 0) + Math.abs(entry.amount));
  }
  for (const [customerId, total] of spendByCustomer) {
    if (total >= 5000) {
      candidates.push({
        riskType: "SUSPICIOUS_HIGH_VALUE",
        customerId,
        riskScore: Math.min(100, Math.round((total / 5000) * 50)),
        riskSignals: [`R$${total.toFixed(2)} in transactions over the last 24 hours`],
        description: `Real spend of R$${total.toFixed(2)} in a 24-hour window exceeds the review threshold.`,
      });
    }
  }

  // PROHIBITED_PRODUCT — the exact same client-side substring match
  // against prohibited_items already proven in Module 27's
  // checkProductRestrictions, applied here to packages already
  // received rather than a pre-purchase check.
  const { data: packages } = await supabase
    .from("packages")
    .select("id, customer_id, description, merchant")
    .not("status", "eq", "SHIPPED")
    .returns<{ id: string; customer_id: string; description: string | null; merchant: string | null }[]>();

  const { data: prohibitedRules } = await supabase.from("prohibited_items").select("item_pattern, reason");

  for (const pkg of packages ?? []) {
    const haystack = `${pkg.description ?? ""} ${pkg.merchant ?? ""}`.toLowerCase();
    for (const rule of prohibitedRules ?? []) {
      const needle = rule.item_pattern.replace(/%/g, "").toLowerCase().trim();
      if (needle && haystack.includes(needle)) {
        candidates.push({
          riskType: "PROHIBITED_PRODUCT",
          customerId: pkg.customer_id,
          referenceType: "PACKAGE",
          referenceId: pkg.id,
          riskScore: 80,
          riskSignals: [`Matched prohibited pattern: "${rule.item_pattern}" (${rule.reason})`],
          description: `Package matches a known prohibited-item pattern: ${rule.reason}`,
        });
        break;
      }
    }
  }

  // SELLER_COLLUSION_PATTERN — the same buyer repeatedly purchasing
  // from the same seller in the internal marketplace (Module 63),
  // real repeated-pair counting, not a fabricated heuristic.
  const { data: purchases } = await supabase
    .from("marketplace_purchases")
    .select("buyer_id, marketplace_listings(seller_id)")
    .returns<{ buyer_id: string; marketplace_listings: { seller_id: string } | null }[]>();

  const pairCounts = new Map<string, { buyerId: string; sellerId: string; count: number }>();
  for (const p of purchases ?? []) {
    const sellerId = p.marketplace_listings?.seller_id;
    if (!sellerId || sellerId === p.buyer_id) continue;
    const key = `${p.buyer_id}:${sellerId}`;
    const existing = pairCounts.get(key);
    pairCounts.set(key, { buyerId: p.buyer_id, sellerId, count: (existing?.count ?? 0) + 1 });
  }
  for (const { buyerId, sellerId, count } of pairCounts.values()) {
    if (count >= 3) {
      candidates.push({
        riskType: "SELLER_COLLUSION_PATTERN",
        customerId: buyerId,
        riskScore: Math.min(100, count * 20),
        riskSignals: [`${count} separate purchases from the same seller (${sellerId})`],
        description: `Real repeated buyer-seller pair in the internal marketplace: ${count} purchases from one seller.`,
      });
    }
  }

  return candidates;
}

export async function createFlagsFromCandidates(supabase: SupabaseClient, candidates: FraudCandidate[]): Promise<number> {
  let created = 0;

  for (const c of candidates) {
    const { data: existing } = await supabase
      .from("fraud_review_queue")
      .select("id")
      .eq("customer_id", c.customerId)
      .eq("risk_type", c.riskType)
      .in("status", ["OPEN", "IN_REVIEW"])
      .maybeSingle();

    if (existing) continue;

    const { error } = await supabase.from("fraud_review_queue").insert({
      risk_type: c.riskType,
      customer_id: c.customerId,
      reference_type: c.referenceType || null,
      reference_id: c.referenceId || null,
      risk_score: c.riskScore,
      risk_signals: c.riskSignals,
      description: c.description,
    });

    if (!error) created += 1;
  }

  return created;
}
