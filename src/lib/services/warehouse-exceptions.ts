import type { SupabaseClient } from "@supabase/supabase-js";
import type { ServiceResult } from "./packages";

export type WarehouseExceptionType =
  | "UNKNOWN_RECIPIENT" | "TRACKING_NOT_REGISTERED" | "DAMAGED_ARRIVAL" | "WRONG_PRODUCT" | "MISSING_PRODUCT"
  | "RESTRICTED_PRODUCT" | "DANGEROUS_GOODS" | "EXCESSIVE_DIMENSIONS" | "UNPAID_ORDER" | "STORAGE_DEADLINE_REACHED"
  | "SELLER_INVOICE_MISSING" | "CUSTOMER_INSTRUCTIONS_UNCLEAR" | "CUSTOMS_INFORMATION_INCOMPLETE";
export type WarehouseExceptionStatus = "OPEN" | "IN_PROGRESS" | "RESOLVED" | "CANNOT_RESOLVE";

export interface WarehouseException {
  id: string;
  exception_type: WarehouseExceptionType;
  package_id: string | null;
  customer_id: string | null;
  description: string;
  owner_id: string | null;
  deadline: string | null;
  status: WarehouseExceptionStatus;
  resolution_notes: string | null;
  resolved_by: string | null;
  resolved_at: string | null;
  created_at: string;
}

export interface CreateExceptionInput {
  exceptionType: WarehouseExceptionType;
  packageId?: string;
  customerId?: string;
  description: string;
  ownerId?: string;
  deadline?: string;
}

export async function createException(supabase: SupabaseClient, createdBy: string, input: CreateExceptionInput): Promise<ServiceResult<{ id: string }>> {
  const { data, error } = await supabase
    .from("warehouse_exceptions")
    .insert({
      exception_type: input.exceptionType,
      package_id: input.packageId || null,
      customer_id: input.customerId || null,
      description: input.description,
      owner_id: input.ownerId || null,
      deadline: input.deadline || null,
      created_by: createdBy,
    })
    .select("id")
    .single();

  return { data, error: error?.message ?? null };
}

export async function listOpenExceptions(supabase: SupabaseClient): Promise<(WarehouseException & { ownerName: string | null })[]> {
  const { data: exceptions } = await supabase
    .from("warehouse_exceptions")
    .select("*")
    .in("status", ["OPEN", "IN_PROGRESS"])
    .order("deadline", { ascending: true, nullsFirst: false })
    .returns<WarehouseException[]>();

  if (!exceptions || exceptions.length === 0) return [];

  // warehouse_exceptions has four separate FKs to profiles
  // (owner_id, resolved_by, created_by, customer_id) — a
  // profiles(...) embed would be ambiguous, and this codebase has no
  // proven precedent for PostgREST's named-constraint disambiguation
  // syntax (!fkey_name). Fetching owner names via a separate query on
  // the distinct owner_ids is the safer, already-proven pattern.
  const ownerIds = [...new Set(exceptions.map((e) => e.owner_id).filter((id): id is string => Boolean(id)))];
  const { data: owners } = ownerIds.length > 0 ? await supabase.from("profiles").select("id, full_name").in("id", ownerIds) : { data: [] };
  const ownerNameById = new Map((owners ?? []).map((o) => [o.id, o.full_name]));

  return exceptions.map((e) => ({ ...e, ownerName: e.owner_id ? (ownerNameById.get(e.owner_id) ?? null) : null }));
}

export async function assignOwner(supabase: SupabaseClient, exceptionId: string, ownerId: string): Promise<ServiceResult<null>> {
  const { error } = await supabase.from("warehouse_exceptions").update({ owner_id: ownerId, status: "IN_PROGRESS" }).eq("id", exceptionId);
  return { data: null, error: error?.message ?? null };
}

export async function resolveException(supabase: SupabaseClient, exceptionId: string, resolvedBy: string, resolutionNotes: string, status: "RESOLVED" | "CANNOT_RESOLVE"): Promise<ServiceResult<null>> {
  const { error } = await supabase
    .from("warehouse_exceptions")
    .update({ status, resolution_notes: resolutionNotes, resolved_by: resolvedBy, resolved_at: new Date().toISOString() })
    .eq("id", exceptionId);

  return { data: null, error: error?.message ?? null };
}

export interface ExceptionCandidate {
  exceptionType: WarehouseExceptionType;
  packageId: string;
  customerId: string | null;
  description: string;
}

/**
 * Real, reliable signals this build already has, composed rather than
 * duplicated — UNKNOWN_RECIPIENT from Module 72's
 * identification_uncertain flag, STORAGE_DEADLINE_REACHED from Module
 * 20's storage_free_until. The other eleven exception types require a
 * human to actually notice something (a wrong item, an unclear
 * instruction, an incomplete customs form) — this function only
 * surfaces candidates for the two types with a real, checkable
 * condition; staff create the rest directly via createException,
 * matching the same honest boundary Module 54's delay-detection
 * already drew between "detectable" and "requires judgment."
 */
export async function findExceptionCandidates(supabase: SupabaseClient): Promise<ExceptionCandidate[]> {
  const candidates: ExceptionCandidate[] = [];

  const { data: unidentified } = await supabase
    .from("packages")
    .select("id, customer_id, merchant")
    .eq("identification_uncertain", true)
    .returns<{ id: string; customer_id: string; merchant: string | null }[]>();

  for (const pkg of unidentified ?? []) {
    candidates.push({
      exceptionType: "UNKNOWN_RECIPIENT",
      packageId: pkg.id,
      customerId: pkg.customer_id,
      description: `Package (${pkg.merchant ?? "unknown merchant"}) was received with an uncertain customer match.`,
    });
  }

  const today = new Date().toISOString();
  const { data: overdueStorage } = await supabase
    .from("packages")
    .select("id, customer_id, merchant, storage_free_until")
    .lt("storage_free_until", today)
    .in("status", ["STORED", "CONSOLIDATING"])
    .returns<{ id: string; customer_id: string; merchant: string | null; storage_free_until: string }[]>();

  for (const pkg of overdueStorage ?? []) {
    candidates.push({
      exceptionType: "STORAGE_DEADLINE_REACHED",
      packageId: pkg.id,
      customerId: pkg.customer_id,
      description: `Package (${pkg.merchant ?? "unknown merchant"}) passed its free-storage deadline (${pkg.storage_free_until}).`,
    });
  }

  return candidates;
}

/**
 * Skips a candidate if an open/in-progress exception of the same
 * type already exists for that package — avoids creating duplicate
 * exceptions every time this runs (e.g. from a cron).
 */
export async function createExceptionsFromCandidates(supabase: SupabaseClient, candidates: ExceptionCandidate[]): Promise<number> {
  let created = 0;

  for (const c of candidates) {
    const { data: existing } = await supabase
      .from("warehouse_exceptions")
      .select("id")
      .eq("package_id", c.packageId)
      .eq("exception_type", c.exceptionType)
      .in("status", ["OPEN", "IN_PROGRESS"])
      .maybeSingle();

    if (existing) continue;

    const { error } = await supabase.from("warehouse_exceptions").insert({
      exception_type: c.exceptionType,
      package_id: c.packageId,
      customer_id: c.customerId,
      description: c.description,
    });

    if (!error) created += 1;
  }

  return created;
}
