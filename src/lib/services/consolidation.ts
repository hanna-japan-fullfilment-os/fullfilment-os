import type { SupabaseClient } from "@supabase/supabase-js";
import type { ConsolidationJob } from "@/lib/types";
import type { ServiceResult } from "./packages";
import { sendEmail } from "@/lib/email";

export async function listConsolidationsForCustomer(
  supabase: SupabaseClient,
  customerId: string
): Promise<ServiceResult<ConsolidationJob[]>> {
  const { data, error } = await supabase
    .from("consolidation_jobs")
    .select("*")
    .eq("customer_id", customerId)
    .order("created_at", { ascending: false })
    .returns<ConsolidationJob[]>();

  return { data: data ?? [], error: error?.message ?? null };
}

/**
 * Thin wrapper around the create_consolidation_job SECURITY DEFINER
 * function (Module 6) — the actual validation (ownership, STORED
 * status, no double-booking a package into two jobs) lives in Postgres,
 * not here. This function exists so both the HTTP API and the web
 * app's Server Action call the exact same code path — including the
 * "consolidation confirmed" notification email (Module 14), which
 * previously only fired from the web app's Server Action and would
 * have silently NOT fired for an API/mobile caller if left there.
 */
export async function requestConsolidation(
  supabase: SupabaseClient,
  packageIds: string[]
): Promise<ServiceResult<string>> {
  const { data, error } = await supabase.rpc("create_consolidation_job", {
    p_package_ids: packageIds,
  });

  if (error) return { data: null, error: error.message };

  // Best-effort — the job is already created regardless of whether this
  // succeeds.
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (user) {
    const { data: profile } = await supabase.from("profiles").select("full_name, email").eq("id", user.id).single();
    if (profile) {
      await sendEmail({
        to: profile.email,
        subject: "Your consolidation request is confirmed",
        body: `Hi ${profile.full_name},\n\nWe've received your request to combine ${packageIds.length} packages into one shipment. Our warehouse team will box and weigh them shortly, and you'll be able to choose a carrier once that's done.\n\n— Hanna Japan`,
      });
    }
  }

  return { data: data as string, error: null };
}

export async function cancelConsolidation(supabase: SupabaseClient, jobId: string): Promise<ServiceResult<null>> {
  const { error } = await supabase.rpc("cancel_consolidation_job", { p_job_id: jobId });
  return { data: null, error: error?.message ?? null };
}
