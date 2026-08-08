"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export interface FacilityInput {
  name: string;
  company?: string;
  contactName?: string;
  phone?: string;
  email?: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  postalCode: string;
  country: string;
}

export async function updateWarehouseFacility(
  facilityId: string,
  input: FacilityInput
): Promise<{ error: string | null }> {
  const supabase = await createClient();

  // RLS ("warehouse_facilities: admin write") rejects this for
  // non-admins at the database.
  const { error } = await supabase
    .from("warehouse_facilities")
    .update({
      name: input.name,
      company: input.company || null,
      contact_name: input.contactName || null,
      phone: input.phone || null,
      email: input.email || null,
      address_line1: input.addressLine1,
      address_line2: input.addressLine2 || null,
      city: input.city,
      postal_code: input.postalCode,
      country: input.country,
      updated_at: new Date().toISOString(),
    })
    .eq("id", facilityId);

  if (error) return { error: error.message };

  revalidatePath("/admin/settings");
  revalidatePath("/customer/warehouse");
  return { error: null };
}
