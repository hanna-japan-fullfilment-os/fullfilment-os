"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import * as packingService from "@/lib/services/packing";

async function requireStaff() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) throw new Error("Not signed in");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (!profile || !["WAREHOUSE", "ADMIN"].includes(profile.role)) {
    throw new Error("Staff access required");
  }

  return { supabase, userId: user.id };
}

export type { BoxSuggestion, PackingQueueJob, BoxAssignment } from "@/lib/services/packing";

export async function selectBoxForJob(jobId: string): Promise<packingService.BoxSuggestion> {
  const { supabase } = await requireStaff();
  return packingService.selectBoxForJob(supabase, jobId);
}

export async function getPackingQueue(): Promise<packingService.PackingQueueJob[]> {
  const { supabase } = await requireStaff();
  return packingService.getPackingQueue(supabase);
}

export async function startPacking(jobId: string): Promise<{ error: string | null }> {
  const { supabase } = await requireStaff();
  const result = await packingService.startPacking(supabase, jobId);
  if (!result.error) {
    revalidatePath("/warehouse/packing");
    revalidatePath(`/warehouse/packing/${jobId}`);
  }
  return result;
}

export async function confirmPacking(
  jobId: string,
  boxAssignments: packingService.BoxAssignment[]
): Promise<{ error: string | null }> {
  const { supabase } = await requireStaff();
  const result = await packingService.confirmPacking(supabase, jobId, boxAssignments);
  if (!result.error) {
    revalidatePath("/warehouse/packing");
    revalidatePath(`/warehouse/packing/${jobId}`);
    revalidatePath("/customer");
    revalidatePath("/customer/consolidate");
  }
  return result;
}
