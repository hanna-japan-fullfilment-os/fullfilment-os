"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import * as exceptionsService from "@/lib/services/warehouse-exceptions";
import type { CreateExceptionInput } from "@/lib/services/warehouse-exceptions";

export async function createExceptionAction(input: CreateExceptionInput): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in" };

  const result = await exceptionsService.createException(supabase, user.id, input);
  if (!result.error) revalidatePath("/warehouse/exceptions");
  return { error: result.error };
}

export async function assignOwnerAction(exceptionId: string, ownerId: string): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const result = await exceptionsService.assignOwner(supabase, exceptionId, ownerId);
  if (!result.error) revalidatePath("/warehouse/exceptions");
  return result;
}

export async function resolveExceptionAction(
  exceptionId: string,
  resolutionNotes: string,
  status: "RESOLVED" | "CANNOT_RESOLVE"
): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in" };

  const result = await exceptionsService.resolveException(supabase, exceptionId, user.id, resolutionNotes, status);
  if (!result.error) revalidatePath("/warehouse/exceptions");
  return result;
}

export async function runDetectionAction(): Promise<{ error: string | null; created: number }> {
  const supabase = await createClient();
  const candidates = await exceptionsService.findExceptionCandidates(supabase);
  const created = await exceptionsService.createExceptionsFromCandidates(supabase, candidates);
  revalidatePath("/warehouse/exceptions");
  return { error: null, created };
}
