import type { SupabaseClient } from "@supabase/supabase-js";

export type WalletTransactionType =
  | "DEPOSIT" | "CASHBACK" | "PROMOTIONAL_CREDIT" | "REFERRAL_REWARD" | "REFUND_TO_WALLET"
  | "SPEND" | "ADJUSTMENT";

export interface WalletTransaction {
  id: string;
  customer_id: string;
  transaction_type: WalletTransactionType;
  amount_brl: number;
  reference_type: string | null;
  reference_id: string | null;
  notes: string | null;
  created_at: string;
}

export interface WalletReservation {
  id: string;
  customer_id: string;
  amount_brl: number;
  status: "ACTIVE" | "RELEASED" | "CONSUMED";
  notes: string | null;
  created_at: string;
  resolved_at: string | null;
}

export interface WalletSummary {
  totalBalanceBrl: number;
  reservedBrl: number;
  availableBrl: number;
  autoApprovalLimitJpy: number | null;
  transactions: WalletTransaction[];
  reservations: WalletReservation[];
}

/**
 * Section 24's Hanna Wallet — built exactly as the source document's
 * own guardrail asks: "the first version can use payment-provider
 * balances or internal credits rather than acting like a bank."
 * There is deliberately no stored balance column anywhere (migration
 * 0060) — the balance is always computed here by summing
 * wallet_transactions, so there is nothing for a customer to
 * self-write the way Module 30's loyalty_points_balance originally
 * could be. "Available" subtracts any ACTIVE reservation (e.g. funds
 * held for an auction bid, Module 31's BID_FOR_ME mode) from the
 * total.
 */
export async function getWalletSummary(supabase: SupabaseClient, customerId: string): Promise<WalletSummary> {
  const [{ data: transactions }, { data: reservations }, { data: profile }] = await Promise.all([
    supabase
      .from("wallet_transactions")
      .select("*")
      .eq("customer_id", customerId)
      .order("created_at", { ascending: false })
      .returns<WalletTransaction[]>(),
    supabase
      .from("wallet_reservations")
      .select("*")
      .eq("customer_id", customerId)
      .order("created_at", { ascending: false })
      .returns<WalletReservation[]>(),
    supabase.from("profiles").select("wallet_auto_approval_limit_jpy").eq("id", customerId).single(),
  ]);

  const txns = transactions ?? [];
  const resvs = reservations ?? [];

  const totalBalanceBrl = txns.reduce((sum, t) => sum + t.amount_brl, 0);
  const reservedBrl = resvs.filter((r) => r.status === "ACTIVE").reduce((sum, r) => sum + r.amount_brl, 0);

  return {
    totalBalanceBrl,
    reservedBrl,
    availableBrl: totalBalanceBrl - reservedBrl,
    autoApprovalLimitJpy: profile?.wallet_auto_approval_limit_jpy ?? null,
    transactions: txns,
    reservations: resvs,
  };
}
