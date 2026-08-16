import type { SupabaseClient } from "@supabase/supabase-js";
import type { ServiceResult } from "./packages";

export type UnboxingEvidenceType =
  | "PACKAGE_CONDITION_BEFORE_OPENING" | "SHIPPING_LABEL" | "CONTINUOUS_OPENING_VIDEO" | "CONTENTS"
  | "SERIAL_NUMBERS" | "VISIBLE_DAMAGE" | "ACCESSORIES" | "PACKING_SLIP";

export const UNBOXING_EVIDENCE_TYPES: UnboxingEvidenceType[] = [
  "PACKAGE_CONDITION_BEFORE_OPENING", "SHIPPING_LABEL", "CONTINUOUS_OPENING_VIDEO", "CONTENTS",
  "SERIAL_NUMBERS", "VISIBLE_DAMAGE", "ACCESSORIES", "PACKING_SLIP",
];

export interface UnboxingEvidenceRecord {
  id: string;
  package_id: string;
  inspection_id: string | null;
  status: "IN_PROGRESS" | "COMPLETE";
  created_by: string;
  created_at: string;
  completed_at: string | null;
}

export interface UnboxingEvidenceItem {
  id: string;
  record_id: string;
  evidence_type: UnboxingEvidenceType;
  media_url: string | null;
  notes: string | null;
  captured_at: string;
}

export async function createRecord(
  supabase: SupabaseClient,
  packageId: string,
  createdBy: string,
  inspectionId?: string
): Promise<ServiceResult<{ id: string }>> {
  const { data, error } = await supabase
    .from("unboxing_evidence_records")
    .insert({ package_id: packageId, created_by: createdBy, inspection_id: inspectionId || null })
    .select("id")
    .single();

  return { data, error: error?.message ?? null };
}

/**
 * Upsert, not plain insert — a unique(record_id, evidence_type)
 * constraint means each evidence type has exactly one entry per
 * record (verified live: a duplicate insert correctly fails), so
 * staff correcting or re-uploading an item needs update semantics,
 * not a second row.
 */
export async function setEvidenceItem(
  supabase: SupabaseClient,
  recordId: string,
  evidenceType: UnboxingEvidenceType,
  input: { mediaUrl?: string; notes?: string }
): Promise<ServiceResult<null>> {
  const { error } = await supabase
    .from("unboxing_evidence_items")
    .upsert(
      { record_id: recordId, evidence_type: evidenceType, media_url: input.mediaUrl || null, notes: input.notes || null, captured_at: new Date().toISOString() },
      { onConflict: "record_id,evidence_type" }
    );

  return { data: null, error: error?.message ?? null };
}

export async function getRecordWithItems(
  supabase: SupabaseClient,
  recordId: string
): Promise<{ record: UnboxingEvidenceRecord | null; items: UnboxingEvidenceItem[] }> {
  const [{ data: record }, { data: items }] = await Promise.all([
    supabase.from("unboxing_evidence_records").select("*").eq("id", recordId).single<UnboxingEvidenceRecord>(),
    supabase.from("unboxing_evidence_items").select("*").eq("record_id", recordId).returns<UnboxingEvidenceItem[]>(),
  ]);

  return { record: record ?? null, items: items ?? [] };
}

export async function getRecordForPackage(supabase: SupabaseClient, packageId: string): Promise<UnboxingEvidenceRecord | null> {
  const { data } = await supabase
    .from("unboxing_evidence_records")
    .select("*")
    .eq("package_id", packageId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle<UnboxingEvidenceRecord>();

  return data ?? null;
}

export async function completeRecord(supabase: SupabaseClient, recordId: string): Promise<ServiceResult<null>> {
  const { error } = await supabase
    .from("unboxing_evidence_records")
    .update({ status: "COMPLETE", completed_at: new Date().toISOString() })
    .eq("id", recordId);

  return { data: null, error: error?.message ?? null };
}
