import type { SupabaseClient } from "@supabase/supabase-js";
import type { Package } from "@/lib/types";

export interface ServiceResult<T> {
  data: T | null;
  error: string | null;
}

export async function listPackagesForCustomer(
  supabase: SupabaseClient,
  customerId: string
): Promise<ServiceResult<Package[]>> {
  const { data, error } = await supabase
    .from("packages")
    .select("*")
    .eq("customer_id", customerId)
    .order("created_at", { ascending: false })
    .returns<Package[]>();

  return { data: data ?? [], error: error?.message ?? null };
}

export async function getPackageForCustomer(
  supabase: SupabaseClient,
  customerId: string,
  packageId: string
): Promise<ServiceResult<Package>> {
  const { data, error } = await supabase
    .from("packages")
    .select("*")
    .eq("id", packageId)
    .eq("customer_id", customerId)
    .single<Package>();

  if (error) return { data: null, error: "Package not found" };
  return { data, error: null };
}

export interface CreateTrackingPackageInput {
  trackingNumber: string;
  merchant: string;
  description?: string;
  expectedArrivalDate?: string;
}

/**
 * The customer-facing "register a tracking number" action — always
 * creates a package in EXPECTED status. RLS ("packages: customer insert
 * own expected") enforces customer_id and status server-side
 * regardless of what's passed here, same as before this became a
 * shared service; this validation is a better error message, not the
 * actual security boundary.
 */
export async function createTrackingPackage(
  supabase: SupabaseClient,
  customerId: string,
  input: CreateTrackingPackageInput
): Promise<ServiceResult<Package>> {
  if (!input.trackingNumber.trim() || !input.merchant.trim()) {
    return { data: null, error: "Tracking number and merchant are required" };
  }

  const { data, error } = await supabase
    .from("packages")
    .insert({
      customer_id: customerId,
      tracking_number: input.trackingNumber,
      merchant: input.merchant,
      description: input.description || null,
      expected_arrival_date: input.expectedArrivalDate || null,
      status: "EXPECTED",
    })
    .select()
    .single<Package>();

  return { data, error: error?.message ?? null };
}

export async function cancelExpectedPackage(
  supabase: SupabaseClient,
  packageId: string
): Promise<ServiceResult<null>> {
  // RLS ("packages: customer delete own while expected") only allows
  // this to succeed if the package is still theirs and still EXPECTED.
  const { error } = await supabase.from("packages").delete().eq("id", packageId);
  return { data: null, error: error?.message ?? null };
}
