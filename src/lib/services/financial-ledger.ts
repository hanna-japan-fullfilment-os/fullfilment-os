import type { SupabaseClient } from "@supabase/supabase-js";

export type LedgerEntryType =
  | "DEPOSIT" | "PRODUCT_PAYMENT" | "JAPANESE_SALES_TAX" | "DOMESTIC_SHIPPING" | "MARKETPLACE_FEE"
  | "HANNA_SHOPPING_FEE" | "PROTECTION_PREMIUM" | "INSPECTION_FEE" | "STORAGE_FEE" | "PACKAGING_FEE"
  | "INTERNATIONAL_SHIPPING" | "INSURANCE" | "REFUND" | "CREDIT" | "CURRENCY_CONVERSION";

export type LedgerReferenceType = "SHOPPING_REQUEST" | "QUOTATION" | "PACKAGE" | "SHIPMENT" | "CLAIM" | "GROUP_BUY";

export interface LedgerEntry {
  id: string;
  customer_id: string;
  entry_type: LedgerEntryType;
  reference_type: LedgerReferenceType;
  reference_id: string;
  amount: number;
  currency: "JPY" | "BRL";
  description: string;
  created_at: string;
}

/**
 * Section 23's transparent financial ledger — "customers should never
 * see an unexplained additional fee." Every row here is
 * trigger-generated from a real payment event already flowing through
 * this codebase (migration 0059): quotation payment, shipment
 * payment, inspection fees, claim refunds. This function is a read
 * layer, not a source of truth — it never fabricates a row.
 */
export async function getCustomerLedger(supabase: SupabaseClient, customerId: string): Promise<LedgerEntry[]> {
  const { data } = await supabase
    .from("financial_ledger_entries")
    .select("*")
    .eq("customer_id", customerId)
    .order("created_at", { ascending: false })
    .returns<LedgerEntry[]>();

  return data ?? [];
}

export interface LedgerTotals {
  totalChargedJpy: number;
  totalChargedBrl: number;
  totalCreditedJpy: number;
  totalCreditedBrl: number;
}

export function computeLedgerTotals(entries: LedgerEntry[]): LedgerTotals {
  const totals: LedgerTotals = { totalChargedJpy: 0, totalChargedBrl: 0, totalCreditedJpy: 0, totalCreditedBrl: 0 };

  for (const entry of entries) {
    const isCredit = entry.amount < 0;
    const amount = Math.abs(entry.amount);

    if (entry.currency === "JPY") {
      if (isCredit) totals.totalCreditedJpy += amount;
      else totals.totalChargedJpy += amount;
    } else {
      if (isCredit) totals.totalCreditedBrl += amount;
      else totals.totalChargedBrl += amount;
    }
  }

  return totals;
}
