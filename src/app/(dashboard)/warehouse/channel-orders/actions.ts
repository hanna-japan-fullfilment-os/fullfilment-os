"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createServiceRoleClient } from "@/lib/supabase/service";
import { findOrCreateCustomerProfile } from "@/lib/customer-provisioning";

async function requireStaff() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) throw new Error("Not signed in");

  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).single();

  if (!profile || !["WAREHOUSE", "ADMIN"].includes(profile.role)) {
    throw new Error("Staff access required");
  }

  return { supabase, userId: user.id };
}

export interface ChannelOrderInput {
  customerEmail: string;
  customerFullName?: string;
  channel: "WHATSAPP" | "TIKTOK" | "OTHER";
  merchant: string;
  description?: string;
  weightG?: number;
  lengthCm?: number;
  widthCm?: number;
  heightCm?: number;
  trackingNumber?: string;
  carrierName?: string;
  photoUrl?: string;
  notes?: string;
}

export interface ChannelOrderResult {
  error: string | null;
  packageId: string | null;
  accountCreated: boolean;
}

export async function registerChannelOrder(input: ChannelOrderInput): Promise<ChannelOrderResult> {
  const { supabase, userId } = await requireStaff();

  // Account provisioning needs the admin API — a separate service-role
  // client, used only for this one step. Everything else below uses the
  // staff member's own authenticated client, which already has the RLS
  // permissions it needs (packages: staff insert any) — no reason to
  // widen the privilege scope further than the one operation that
  // actually requires it.
  const serviceClient = createServiceRoleClient();
  const provisioned = await findOrCreateCustomerProfile(
    serviceClient,
    input.customerEmail,
    input.customerFullName
  );

  if (!provisioned.profileId) {
    return { error: provisioned.error ?? "Could not find or create customer account", packageId: null, accountCreated: false };
  }

  const { data: pkg, error } = await supabase
    .from("packages")
    .insert({
      customer_id: provisioned.profileId,
      tracking_number: input.trackingNumber || null,
      merchant: input.merchant,
      description: input.description || null,
      status: "EXPECTED",
      source: input.channel,
      carrier_name: input.carrierName || null,
      weight_g: input.weightG ?? null,
      length_cm: input.lengthCm ?? null,
      width_cm: input.widthCm ?? null,
      height_cm: input.heightCm ?? null,
      photo_url: input.photoUrl || null,
      notes: input.notes || null,
      received_by: userId,
    })
    .select("id")
    .single();

  if (error) {
    return { error: error.message, packageId: null, accountCreated: provisioned.created };
  }

  revalidatePath("/warehouse/inventory");
  return { error: null, packageId: pkg.id, accountCreated: provisioned.created };
}
