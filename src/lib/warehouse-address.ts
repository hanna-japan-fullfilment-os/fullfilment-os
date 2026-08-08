import type { SupabaseClient } from "@supabase/supabase-js";
import type { WarehouseFacility } from "./types";

// Fallback only — used if the database has no warehouse_facilities row
// at all (shouldn't happen, Module 17's migration seeds one), so the
// app degrades to something sane rather than crashing. The real,
// editable facility now lives in the database — see /admin/settings.
const FALLBACK_FACILITY: Pick<
  WarehouseFacility,
  "name" | "address_line1" | "address_line2" | "city" | "postal_code" | "country" | "phone" | "email"
> = {
  name: "Hanna Japan Warehouse",
  address_line1: "1-2-3 Higashi-Shinagawa",
  address_line2: "Shinagawa-ku",
  city: "Tokyo",
  postal_code: "140-0002",
  country: "Japan",
  phone: "+81-3-0000-0000",
  email: "support@hannajapan.example",
};

/**
 * Fetches the default warehouse facility from the database
 * (Module 17) — this replaced a hardcoded constant that required a
 * code change and redeploy to update. Falls back to a fixed default
 * only if the table is somehow empty.
 */
export async function getDefaultWarehouseFacility(supabase: SupabaseClient): Promise<WarehouseFacility> {
  const { data } = await supabase
    .from("warehouse_facilities")
    .select("*")
    .eq("is_default", true)
    .limit(1)
    .maybeSingle<WarehouseFacility>();

  if (data) return data;

  return {
    id: "",
    company: null,
    contact_name: null,
    is_default: true,
    created_at: "",
    updated_at: "",
    ...FALLBACK_FACILITY,
  };
}

/**
 * The exact lines a customer should paste into the "shipping address"
 * field at a Japanese store checkout. The warehouse code goes in
 * parentheses right after the customer's name — that's the piece staff
 * match incoming packages against, so it must never be dropped.
 */
export function buildAddressLines(fullName: string, warehouseCode: string, facility: WarehouseFacility): string[] {
  return [
    `${fullName} (${warehouseCode})`,
    facility.name,
    facility.address_line1,
    ...(facility.address_line2 ? [facility.address_line2] : []),
    `${facility.city} ${facility.postal_code}`,
    facility.country,
    ...(facility.phone ? [`Tel: ${facility.phone}`] : []),
  ];
}
