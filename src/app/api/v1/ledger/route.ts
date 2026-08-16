import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiSuccess } from "@/lib/api/response";
import { getCustomerLedger, computeLedgerTotals } from "@/lib/services/financial-ledger";

/**
 * GET /api/v1/ledger
 * Auth: Bearer <token>
 *
 * Module 42 — Section 23's transparent financial ledger. Every entry
 * is trigger-generated from a real payment event, never fabricated.
 */
export async function GET(request: NextRequest) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const entries = await getCustomerLedger(authResult.auth.supabase, authResult.auth.userId);
  const totals = computeLedgerTotals(entries);
  return apiSuccess({ entries, totals });
}
