import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiSuccess } from "@/lib/api/response";
import { getWalletSummary } from "@/lib/services/hanna-wallet";

/**
 * GET /api/v1/wallet
 * Auth: Bearer <token>
 *
 * Module 43 — Section 24's Hanna Wallet. Balance is always computed
 * from wallet_transactions, never stored — see the service for why.
 */
export async function GET(request: NextRequest) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const summary = await getWalletSummary(authResult.auth.supabase, authResult.auth.userId);
  return apiSuccess(summary);
}
