"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import * as claimsService from "@/lib/services/claims";

export type { CreateClaimInput, ClaimType } from "@/lib/services/claims";

export async function createClaim(input: claimsService.CreateClaimInput) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { data: null, error: "Not signed in" };

  const result = await claimsService.createClaim(supabase, user.id, input);
  if (!result.error) revalidatePath("/customer/claims");
  return result;
}

export async function getClaimDetail(claimId: string) {
  const supabase = await createClient();
  return claimsService.getClaimDetail(supabase, claimId);
}

export async function addEvidence(
  claimId: string,
  fileUrl: string,
  fileType: string,
  description?: string
): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in" };

  const result = await claimsService.addEvidence(supabase, claimId, user.id, fileUrl, fileType, description);
  if (!result.error) revalidatePath(`/customer/claims/${claimId}`);
  return result;
}

export async function uploadClaimEvidenceFile(
  formData: FormData
): Promise<{ url: string | null; error: string | null }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { url: null, error: "Not signed in" };

  const file = formData.get("file") as File | null;
  if (!file || file.size === 0) return { url: null, error: "No file provided" };

  const extension = file.name.split(".").pop() ?? "jpg";
  const path = `${user.id}/${crypto.randomUUID()}.${extension}`;

  const { error: uploadError } = await supabase.storage
    .from("claim-evidence")
    .upload(path, file, { contentType: file.type });

  if (uploadError) return { url: null, error: uploadError.message };

  const { data } = supabase.storage.from("claim-evidence").getPublicUrl(path);
  return { url: data.publicUrl, error: null };
}
