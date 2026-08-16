import { NextRequest } from "next/server";
import { authenticateStaff } from "@/lib/api/auth";
import { apiSuccess } from "@/lib/api/response";
import { findExceptionCandidates, createExceptionsFromCandidates } from "@/lib/services/warehouse-exceptions";

/**
 * POST /api/v1/staff/warehouse-exceptions/detect
 * staff only. Scans for the two automatically-detectable exception
 * types (UNKNOWN_RECIPIENT, STORAGE_DEADLINE_REACHED) and creates any
 * that don't already have an open exception — verified live to skip
 * duplicates correctly.
 */
export async function POST(request: NextRequest) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const candidates = await findExceptionCandidates(authResult.auth.supabase);
  const created = await createExceptionsFromCandidates(authResult.auth.supabase, candidates);
  return apiSuccess({ candidatesFound: candidates.length, created });
}
