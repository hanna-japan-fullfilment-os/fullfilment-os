import type { SupabaseClient } from "@supabase/supabase-js";
import { sendEmail } from "@/lib/email";
import { sendWhatsAppMessage } from "@/lib/whatsapp";
import type { CustomerSearchResult, Package, PackageStatus, ReceivingAction } from "@/lib/types";
import type { ServiceResult } from "./packages";

export async function logReceivingEvent(
  supabase: SupabaseClient,
  packageId: string,
  staffId: string,
  action: ReceivingAction,
  notes?: string
) {
  // Best-effort: a failure to log the audit trail shouldn't roll back or
  // block the package mutation that already succeeded.
  const { error } = await supabase.from("receiving_events").insert({
    package_id: packageId,
    staff_id: staffId,
    action,
    notes: notes ?? null,
  });
  if (error) {
    console.error("Failed to log receiving event:", error.message);
  }
}

export async function searchCustomers(supabase: SupabaseClient, query: string): Promise<CustomerSearchResult[]> {
  const q = query.trim();
  if (!q) return [];

  const [byNameEmail, byCode] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, full_name, email, warehouse_accounts(warehouse_code)")
      .eq("role", "CUSTOMER")
      .or(`full_name.ilike.%${q}%,email.ilike.%${q}%`)
      .limit(10),
    supabase
      .from("warehouse_accounts")
      .select("user_id, warehouse_code, profiles(full_name, email)")
      .ilike("warehouse_code", `%${q}%`)
      .limit(10),
  ]);

  const results = new Map<string, CustomerSearchResult>();

  for (const row of byNameEmail.data ?? []) {
    const wa = Array.isArray(row.warehouse_accounts) ? row.warehouse_accounts[0] : row.warehouse_accounts;
    results.set(row.id, {
      id: row.id,
      full_name: row.full_name,
      email: row.email,
      warehouse_code: wa?.warehouse_code ?? null,
    });
  }

  for (const row of byCode.data ?? []) {
    const profile = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
    if (!profile) continue;
    results.set(row.user_id, {
      id: row.user_id,
      full_name: profile.full_name,
      email: profile.email,
      warehouse_code: row.warehouse_code,
    });
  }

  return Array.from(results.values());
}

export interface PackageInput {
  customerId: string;
  trackingNumber?: string;
  merchant?: string;
  description?: string;
  status: PackageStatus;
  weightG?: number;
  lengthCm?: number;
  widthCm?: number;
  heightCm?: number;
  notes?: string;
  photoUrl?: string;
}

export async function createStaffPackage(
  supabase: SupabaseClient,
  userId: string,
  input: PackageInput
): Promise<ServiceResult<{ id: string }>> {
  const receivedDate = input.status !== "EXPECTED" ? new Date().toISOString().slice(0, 10) : null;

  const { data, error } = await supabase
    .from("packages")
    .insert({
      customer_id: input.customerId,
      tracking_number: input.trackingNumber || null,
      merchant: input.merchant || null,
      description: input.description || null,
      status: input.status,
      weight_g: input.weightG ?? null,
      length_cm: input.lengthCm ?? null,
      width_cm: input.widthCm ?? null,
      height_cm: input.heightCm ?? null,
      notes: input.notes || null,
      photo_url: input.photoUrl || null,
      received_date: receivedDate,
      received_by: userId,
    })
    .select("id")
    .single();

  if (error) return { data: null, error: error.message };

  await logReceivingEvent(supabase, data.id, userId, "REGISTERED", `Status set to ${input.status}`);
  return { data, error: null };
}

export interface PackageUpdateInput {
  packageId: string;
  merchant?: string;
  description?: string;
  status: PackageStatus;
  weightG?: number;
  lengthCm?: number;
  widthCm?: number;
  heightCm?: number;
  notes?: string;
  photoUrl?: string;
  shelfLocation?: string;
  inspectionPhotoUrl?: string;
  wasOpened?: boolean;
  wasRepacked?: boolean;
  retailBoxRemoved?: boolean;
  bubbleWrapAdded?: boolean;
  storageFeeJpy?: number;
  inspectionResult?: "PENDING" | "PASSED" | "FAILED" | "NEEDS_REVIEW";
  inspectionNotes?: string;
}

export async function updateStaffPackage(
  supabase: SupabaseClient,
  userId: string,
  input: PackageUpdateInput
): Promise<ServiceResult<null>> {
  const { data: existing } = await supabase
    .from("packages")
    .select("status, received_date, received_by")
    .eq("id", input.packageId)
    .single();

  const receivedDate =
    existing?.received_date ?? (input.status !== "EXPECTED" ? new Date().toISOString().slice(0, 10) : null);

  const { error } = await supabase
    .from("packages")
    .update({
      merchant: input.merchant || null,
      description: input.description || null,
      status: input.status,
      weight_g: input.weightG ?? null,
      length_cm: input.lengthCm ?? null,
      width_cm: input.widthCm ?? null,
      height_cm: input.heightCm ?? null,
      notes: input.notes || null,
      photo_url: input.photoUrl || null,
      received_date: receivedDate,
      received_by: existing?.received_by ?? userId,
      shelf_location: input.shelfLocation || null,
      inspection_photo_url: input.inspectionPhotoUrl || null,
      was_opened: input.wasOpened ?? false,
      was_repacked: input.wasRepacked ?? false,
      retail_box_removed: input.retailBoxRemoved ?? false,
      bubble_wrap_added: input.bubbleWrapAdded ?? false,
      storage_fee_jpy: input.storageFeeJpy ?? 0,
      inspection_result: input.inspectionResult || null,
      inspection_notes: input.inspectionNotes || null,
    })
    .eq("id", input.packageId);

  if (error) return { data: null, error: error.message };

  await logReceivingEvent(supabase, input.packageId, userId, "UPDATED", `Status set to ${input.status}`);
  return { data: null, error: null };
}

export async function getExpectedPackagesForCustomer(
  supabase: SupabaseClient,
  customerId: string
): Promise<Package[]> {
  const { data } = await supabase
    .from("packages")
    .select("*")
    .eq("customer_id", customerId)
    .eq("status", "EXPECTED")
    .order("created_at", { ascending: false })
    .returns<Package[]>();

  return data ?? [];
}

export interface ReceivePackageInput {
  customerId: string;
  customerEmail: string;
  customerName: string;
  existingPackageId?: string;
  trackingNumber?: string;
  merchant: string;
  description?: string;
  weightG?: number;
  lengthCm?: number;
  widthCm?: number;
  heightCm?: number;
  notes?: string;
  photoUrl?: string;
  warehouseLocation?: string;
  identificationUncertain?: boolean;
}

export interface ReceivePackageResult {
  error: string | null;
  packageId: string | null;
  notified: boolean;
}

export async function receivePackage(
  supabase: SupabaseClient,
  userId: string,
  input: ReceivePackageInput
): Promise<ReceivePackageResult> {
  const receivedDate = new Date().toISOString().slice(0, 10);
  let packageId = input.existingPackageId ?? null;

  if (packageId) {
    const { error } = await supabase
      .from("packages")
      .update({
        status: "ARRIVED",
        merchant: input.merchant,
        description: input.description || null,
        weight_g: input.weightG ?? null,
        length_cm: input.lengthCm ?? null,
        width_cm: input.widthCm ?? null,
        height_cm: input.heightCm ?? null,
        notes: input.notes || null,
        photo_url: input.photoUrl || null,
        warehouse_location: input.warehouseLocation || null,
        identification_uncertain: input.identificationUncertain ?? false,
        received_date: receivedDate,
        received_by: userId,
      })
      .eq("id", packageId);

    if (error) return { error: error.message, packageId: null, notified: false };
  } else {
    const { data, error } = await supabase
      .from("packages")
      .insert({
        customer_id: input.customerId,
        tracking_number: input.trackingNumber || null,
        merchant: input.merchant,
        description: input.description || null,
        status: "ARRIVED",
        weight_g: input.weightG ?? null,
        length_cm: input.lengthCm ?? null,
        width_cm: input.widthCm ?? null,
        height_cm: input.heightCm ?? null,
        notes: input.notes || null,
        photo_url: input.photoUrl || null,
        warehouse_location: input.warehouseLocation || null,
        identification_uncertain: input.identificationUncertain ?? false,
        received_date: receivedDate,
        received_by: userId,
      })
      .select("id")
      .single();

    if (error) return { error: error.message, packageId: null, notified: false };
    packageId = data.id;
  }

  if (!packageId) {
    return { error: "Unexpected error: no package id after receive", packageId: null, notified: false };
  }

  await logReceivingEvent(
    supabase,
    packageId,
    userId,
    "RECEIVED",
    input.existingPackageId ? "Matched to a pre-registered tracking number" : "Registered on arrival"
  );

  const emailResult = await sendEmail({
    to: input.customerEmail,
    subject: "Your package arrived at Hanna Japan Warehouse",
    body: `Hi ${input.customerName},\n\nYour package from ${input.merchant} has arrived at Hanna Japan Warehouse and is being logged in. You can see its status any time from your dashboard.\n\n— Hanna Japan`,
  });

  // Section 1: proactive notifications across email AND WhatsApp.
  // Best-effort, doesn't affect the NOTIFIED/NOTIFY_FAILED event below
  // (that still reflects email specifically, which is the more
  // reliable/always-available channel).
  const { data: customerProfile } = await supabase.from("profiles").select("phone").eq("id", input.customerId).single();
  if (customerProfile?.phone) {
    await sendWhatsAppMessage(
      customerProfile.phone,
      `Your package arrived at Hanna Japan Warehouse\n\nHi ${input.customerName}, your package from ${input.merchant} has arrived and is being logged in.`
    );
  }

  await logReceivingEvent(
    supabase,
    packageId,
    userId,
    emailResult.ok ? "NOTIFIED" : "NOTIFY_FAILED",
    emailResult.mocked ? "Email provider not configured — logged only" : emailResult.error
  );

  return { error: null, packageId, notified: emailResult.ok };
}

export interface TrackingMatchResult {
  package: Package;
  customer: CustomerSearchResult;
}

export async function findExpectedPackageByTrackingNumber(
  supabase: SupabaseClient,
  trackingNumber: string
): Promise<TrackingMatchResult | null> {
  const trimmed = trackingNumber.trim();
  if (!trimmed) return null;

  const { data: pkg } = await supabase
    .from("packages")
    .select("*, profiles(id, full_name, email, warehouse_accounts(warehouse_code))")
    .eq("status", "EXPECTED")
    .ilike("tracking_number", trimmed)
    .maybeSingle<
      Package & {
        profiles: {
          id: string;
          full_name: string;
          email: string;
          warehouse_accounts: { warehouse_code: string }[] | null;
        } | null;
      }
    >();

  if (!pkg || !pkg.profiles) return null;

  const wa = Array.isArray(pkg.profiles.warehouse_accounts)
    ? pkg.profiles.warehouse_accounts[0]
    : pkg.profiles.warehouse_accounts;

  return {
    package: pkg,
    customer: {
      id: pkg.profiles.id,
      full_name: pkg.profiles.full_name,
      email: pkg.profiles.email,
      warehouse_code: wa?.warehouse_code ?? null,
    },
  };
}
