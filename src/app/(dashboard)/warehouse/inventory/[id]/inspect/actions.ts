"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import * as inspectionService from "@/lib/services/inspection";

export type { InspectionChecklist, InspectionTier, InspectionOverallResult } from "@/lib/services/inspection";

export async function recordInspection(
  packageId: string,
  input: inspectionService.RecordInspectionInput
): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in" };

  const { error } = await inspectionService.recordInspection(supabase, user.id, packageId, input);
  if (!error) {
    revalidatePath(`/warehouse/inventory/${packageId}`);
    revalidatePath(`/warehouse/inventory/${packageId}/inspect`);
    revalidatePath("/warehouse/inspection-queue");
    revalidatePath("/customer/packages");
  }
  return { error };
}

export async function uploadInspectionMedia(
  formData: FormData
): Promise<{ url: string | null; error: string | null }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { url: null, error: "Not signed in" };

  const file = formData.get("file") as File | null;
  if (!file || file.size === 0) {
    return { url: null, error: "No file provided" };
  }

  const extension = file.name.split(".").pop() ?? "jpg";
  const path = `${crypto.randomUUID()}.${extension}`;

  const { error: uploadError } = await supabase.storage
    .from("inspection-media")
    .upload(path, file, { contentType: file.type });

  if (uploadError) {
    return { url: null, error: uploadError.message };
  }

  const { data } = supabase.storage.from("inspection-media").getPublicUrl(path);
  return { url: data.publicUrl, error: null };
}
