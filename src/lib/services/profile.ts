import type { SupabaseClient } from "@supabase/supabase-js";
import { buildAddressLines, getDefaultWarehouseFacility } from "@/lib/warehouse-address";
import type { Profile, WarehouseAccount } from "@/lib/types";
import type { ServiceResult } from "./packages";

export interface MeResponse {
  profile: Profile;
  warehouseAccount: WarehouseAccount | null;
  /**
   * The exact lines a customer pastes into a Japanese store's shipping
   * address field — only present for CUSTOMER role, since staff/admin
   * accounts don't have a warehouse account to ship to.
   */
  warehouseAddressLines: string[] | null;
}

/**
 * The "who am I" bootstrap call — this didn't exist anywhere in the
 * API until now, which was a real gap: every other /api/v1/ route
 * assumes the caller already knows their own user ID, role, and
 * (for customers) warehouse code, but nothing let a fresh client
 * ask for that after signing in. Every client that isn't the original
 * web app (a mobile app, a Lovable-built frontend, anything else) needs
 * exactly this as its first authenticated call.
 */
export async function getMe(supabase: SupabaseClient, userId: string): Promise<ServiceResult<MeResponse>> {
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", userId)
    .single<Profile>();

  if (profileError || !profile) return { data: null, error: profileError?.message ?? "Profile not found" };

  if (profile.role !== "CUSTOMER") {
    return { data: { profile, warehouseAccount: null, warehouseAddressLines: null }, error: null };
  }

  const { data: warehouseAccount } = await supabase
    .from("warehouse_accounts")
    .select("*")
    .eq("user_id", userId)
    .single<WarehouseAccount>();

  let warehouseAddressLines: string[] | null = null;
  if (warehouseAccount) {
    const facility = await getDefaultWarehouseFacility(supabase);
    warehouseAddressLines = buildAddressLines(profile.full_name || profile.email, warehouseAccount.warehouse_code, facility);
  }

  return { data: { profile, warehouseAccount: warehouseAccount ?? null, warehouseAddressLines }, error: null };
}

export interface ProfileUpdateInput {
  fullName: string;
  company?: string;
  phone?: string;
  addressLine1?: string;
  addressLine2?: string;
  buildingApartment?: string;
  city?: string;
  stateProvince?: string;
  postalCode?: string;
  country?: string;
  cpf?: string;
  taxId?: string;
  taxIdType?: Profile["tax_id_type"];
  skinType?: string;
  hairType?: string;
  knownAllergens?: string[];
  avoidFragrance?: boolean;
  beautyNotes?: string;
}

/**
 * Deliberately does not accept `role` — the prevent_role_self_escalation
 * trigger would revert it anyway, but there's no reason to even attempt
 * it from a legitimate profile edit. Role changes go through
 * updateUserRole (src/lib/services/users.ts), admin-only.
 */
export async function updateMyProfile(
  supabase: SupabaseClient,
  userId: string,
  input: ProfileUpdateInput
): Promise<ServiceResult<null>> {
  const { error } = await supabase
    .from("profiles")
    .update({
      full_name: input.fullName,
      company: input.company || null,
      phone: input.phone || null,
      address_line1: input.addressLine1 || null,
      address_line2: input.addressLine2 || null,
      building_apartment: input.buildingApartment || null,
      city: input.city || null,
      state_province: input.stateProvince || null,
      postal_code: input.postalCode || null,
      country: input.country || null,
      cpf: input.cpf || null,
      tax_id: input.taxId || null,
      tax_id_type: input.taxIdType || null,
      skin_type: input.skinType || null,
      hair_type: input.hairType || null,
      known_allergens: input.knownAllergens || null,
      avoid_fragrance: input.avoidFragrance ?? false,
      beauty_notes: input.beautyNotes || null,
    })
    .eq("id", userId);

  return { data: null, error: error?.message ?? null };
}
