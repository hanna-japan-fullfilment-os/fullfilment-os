"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getShippingOptions, computeBillableWeightG } from "@/lib/shipping";
import { createShipment, payForShipment as payForShipmentService } from "@/lib/services/shipments";
import type { ConsolidationJob, CustomsPurpose, ShippingCarrier, ShippingRate } from "@/lib/types";

export async function getCheckoutJob(jobId: string): Promise<{
  job: ConsolidationJob | null;
  options: ShippingRate[];
  billableWeightG: number | null;
  actualWeightG: number | null;
  boxCount: number;
  error: string | null;
}> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { job: null, options: [], billableWeightG: null, actualWeightG: null, boxCount: 0, error: "Not signed in" };
  }

  const { data: job } = await supabase
    .from("consolidation_jobs")
    .select("*")
    .eq("id", jobId)
    .eq("customer_id", user.id)
    .single<ConsolidationJob>();

  if (!job) {
    return { job: null, options: [], billableWeightG: null, actualWeightG: null, boxCount: 0, error: "Job not found" };
  }
  if (job.status !== "PACKED") {
    return {
      job,
      options: [],
      billableWeightG: null,
      actualWeightG: null,
      boxCount: 0,
      error: "This job isn't packed yet, so it can't be shipped.",
    };
  }

  const { data: existingShipment } = await supabase
    .from("shipments")
    .select("id")
    .eq("consolidation_job_id", jobId)
    .maybeSingle();

  if (existingShipment) {
    return {
      job,
      options: [],
      billableWeightG: null,
      actualWeightG: null,
      boxCount: 0,
      error: "already-has-shipment",
    };
  }

  const { data: profile } = await supabase.from("profiles").select("country").eq("id", user.id).single();

  if (!profile?.country) {
    return {
      job,
      options: [],
      billableWeightG: null,
      actualWeightG: null,
      boxCount: 0,
      error: "Add a destination country to your profile before checking out.",
    };
  }

  const { data: jobBoxes } = await supabase.from("job_boxes").select("actual_weight_kg").eq("job_id", jobId);
  const actualWeightG = Math.round((jobBoxes ?? []).reduce((sum, b) => sum + b.actual_weight_kg, 0) * 1000);
  const boxCount = jobBoxes?.length ?? 0;

  const weightG = await computeBillableWeightG(supabase, jobId);
  const options = await getShippingOptions(supabase, profile.country, weightG);

  return { job, options, billableWeightG: weightG, actualWeightG, boxCount, error: null };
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
): Promise<{ error: string | null; mocked: boolean; checkoutUrl: string | null }> {
  const supabase = await createClient();
  const headersList = await headers();
  const origin = headersList.get("origin") ?? `https://${headersList.get("host")}`;

  const result = await payForShipmentService(
    supabase,
    shipmentId,
    `${origin}/customer/shipments?payment=success`,
    `${origin}/customer/shipments?payment=cancelled`
  );

  if (!result.error) {
    revalidatePath("/customer/shipments");
    revalidatePath("/customer");
  }

  return result;
}
