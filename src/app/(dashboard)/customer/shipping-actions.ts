"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getShippingOptions } from "@/lib/shipping";
import { createShipment, payForShipment as payForShipmentService } from "@/lib/services/shipments";
import type { ConsolidationJob, CustomsPurpose, ShippingCarrier, ShippingRate } from "@/lib/types";

export async function getCheckoutJob(jobId: string): Promise<{
  job: ConsolidationJob | null;
  options: ShippingRate[];
  error: string | null;
}> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { job: null, options: [], error: "Not signed in" };

  const { data: job } = await supabase
    .from("consolidation_jobs")
    .select("*")
    .eq("id", jobId)
    .eq("customer_id", user.id)
    .single<ConsolidationJob>();

  if (!job) return { job: null, options: [], error: "Job not found" };
  if (job.status !== "PACKED") {
    return { job, options: [], error: "This job isn't packed yet, so it can't be shipped." };
  }

  const { data: existingShipment } = await supabase
    .from("shipments")
    .select("id")
    .eq("consolidation_job_id", jobId)
    .maybeSingle();

  if (existingShipment) {
    return { job, options: [], error: "already-has-shipment" };
  }

  const { data: profile } = await supabase.from("profiles").select("country").eq("id", user.id).single();

  if (!profile?.country) {
    return { job, options: [], error: "Add a destination country to your profile before checking out." };
  }

  const weightG = Math.round((job.actual_weight_kg ?? 0) * 1000);
  const options = await getShippingOptions(supabase, profile.country, weightG);

  return { job, options, error: null };
}

export async function createShipmentDraft(
  jobId: string,
  carrier: ShippingCarrier,
  customsPurpose: CustomsPurpose
): Promise<{ error: string | null; shipmentId: string | null }> {
  const supabase = await createClient();

  const { data, error } = await createShipment(supabase, jobId, carrier, customsPurpose);

  if (error) return { error, shipmentId: null };

  revalidatePath("/customer/consolidate");
  revalidatePath("/customer/shipments");
  return { error: null, shipmentId: data };
}

export async function payForShipment(
  shipmentId: string
): Promise<{ error: string | null; mocked: boolean }> {
  const supabase = await createClient();

  const result = await payForShipmentService(supabase, shipmentId);

  if (!result.error) {
    revalidatePath("/customer/shipments");
    revalidatePath("/customer");
  }

  return result;
}
