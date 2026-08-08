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
