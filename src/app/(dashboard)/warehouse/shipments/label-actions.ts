"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import * as labelsService from "@/lib/services/labels-service";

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

  return { supabase };
}

export async function createShippingLabel(shipmentId: string): Promise<{ error: string | null }> {
  const { supabase } = await requireStaff();
  const result = await labelsService.createShippingLabel(supabase, shipmentId);
  if (!result.error) {
    revalidatePath(`/warehouse/shipments/${shipmentId}`);
    revalidatePath("/warehouse/shipments");
  }
  return result;
}

export async function getSignedDocumentUrl(path: string): Promise<string | null> {
  const { supabase } = await requireStaff();
  return labelsService.getSignedDocumentUrl(supabase, path);
}
