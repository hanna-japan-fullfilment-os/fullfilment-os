"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import * as customsService from "@/lib/services/customs";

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

export async function getShipmentsForStaff() {
  const { supabase } = await requireStaff();
  return customsService.getShipmentsForStaff(supabase);
}

export async function buildCustomsDeclaration(shipmentId: string): Promise<{ error: string | null }> {
  const { supabase, userId } = await requireStaff();
  const result = await customsService.buildCustomsDeclaration(supabase, userId, shipmentId);
  if (!result.error) {
    revalidatePath("/warehouse/shipments");
    revalidatePath(`/warehouse/shipments/${shipmentId}`);
  }
  return result;
}

/**
 * Section 53's shipping station: "final evidence photographs" — the
 * one genuine gap this build had against the document's checklist.
 * Reuses the inspection-media bucket (Module 24/59's "staff
 * documenting what they observed" bucket), not package-photos, since
 * this is semantically the same kind of content, not a package photo.
 */
export async function uploadShipmentEvidencePhoto(formData: FormData): Promise<{ url: string | null; error: string | null }> {
  const { supabase } = await requireStaff();

  const file = formData.get("file") as File | null;
  if (!file || file.size === 0) {
    return { url: null, error: "No file provided" };
  }

  const extension = file.name.split(".").pop() ?? "jpg";
  const path = `shipment-evidence/${crypto.randomUUID()}.${extension}`;

  const { error: uploadError } = await supabase.storage.from("inspection-media").upload(path, file, { contentType: file.type });
  if (uploadError) {
    return { url: null, error: uploadError.message };
  }

  const { data } = supabase.storage.from("inspection-media").getPublicUrl(path);
  return { url: data.publicUrl, error: null };
}

export async function addShipmentEvidencePhoto(shipmentId: string, url: string): Promise<{ error: string | null }> {
  const { supabase } = await requireStaff();

  const { data: shipment } = await supabase.from("shipments").select("final_evidence_photo_urls").eq("id", shipmentId).single();
  const existing = shipment?.final_evidence_photo_urls ?? [];

  const { error } = await supabase
    .from("shipments")
    .update({ final_evidence_photo_urls: [...existing, url] })
    .eq("id", shipmentId);

  if (!error) revalidatePath(`/warehouse/shipments/${shipmentId}`);
  return { error: error?.message ?? null };
}
