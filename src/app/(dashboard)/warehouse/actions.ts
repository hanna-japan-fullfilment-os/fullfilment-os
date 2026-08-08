"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import * as warehouseService from "@/lib/services/warehouse";
import type { CustomerSearchResult, Package } from "@/lib/types";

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

// Every function below is a thin wrapper: requireStaff() for the web
// app's cookie-based session, then delegate to the same shared service
// that /api/v1/staff/* calls after its own Bearer-token check. There is
// exactly one implementation of each of these behaviors.

export async function searchCustomers(query: string): Promise<CustomerSearchResult[]> {
  const { supabase } = await requireStaff();
  return warehouseService.searchCustomers(supabase, query);
}

export async function uploadPackagePhoto(formData: FormData): Promise<{ url: string | null; error: string | null }> {
  const { supabase } = await requireStaff();

  const file = formData.get("file") as File | null;
  if (!file || file.size === 0) {
    return { url: null, error: "No file provided" };
  }

  const extension = file.name.split(".").pop() ?? "jpg";
  const path = `${crypto.randomUUID()}.${extension}`;

  const { error: uploadError } = await supabase.storage
    .from("package-photos")
    .upload(path, file, { contentType: file.type });

  if (uploadError) {
    return { url: null, error: uploadError.message };
  }

  const { data } = supabase.storage.from("package-photos").getPublicUrl(path);
  return { url: data.publicUrl, error: null };
}

export type { PackageInput, PackageUpdateInput, ReceivePackageInput, ReceivePackageResult, TrackingMatchResult } from "@/lib/services/warehouse";

export async function createPackage(
  input: warehouseService.PackageInput
): Promise<{ error: string | null; id: string | null }> {
  const { supabase, userId } = await requireStaff();
  const { data, error } = await warehouseService.createStaffPackage(supabase, userId, input);
  if (!error) revalidatePath("/warehouse/inventory");
  return { error, id: data?.id ?? null };
}

export async function updatePackageDetails(input: warehouseService.PackageUpdateInput): Promise<{ error: string | null }> {
  const { supabase, userId } = await requireStaff();
  const { error } = await warehouseService.updateStaffPackage(supabase, userId, input);
  if (!error) {
    revalidatePath("/warehouse/inventory");
    revalidatePath(`/warehouse/inventory/${input.packageId}`);
    revalidatePath("/customer");
    revalidatePath("/customer/packages");
  }
  return { error };
}

export async function getExpectedPackagesForCustomer(customerId: string): Promise<Package[]> {
  const { supabase } = await requireStaff();
  return warehouseService.getExpectedPackagesForCustomer(supabase, customerId);
}

export async function receivePackage(
  input: warehouseService.ReceivePackageInput
): Promise<warehouseService.ReceivePackageResult> {
  const { supabase, userId } = await requireStaff();
  const result = await warehouseService.receivePackage(supabase, userId, input);
  if (!result.error) {
    revalidatePath("/warehouse/inventory");
    revalidatePath("/warehouse");
    revalidatePath("/customer");
    revalidatePath("/customer/packages");
  }
  return result;
}

export async function getRecentReceivingEvents(limit = 20) {
  const { supabase } = await requireStaff();

  const { data } = await supabase
    .from("receiving_events")
    .select("id, action, notes, created_at, packages(merchant, tracking_number), profiles(full_name)")
    .order("created_at", { ascending: false })
    .limit(limit);

  return data ?? [];
}

export async function linkProductToPackage(packageId: string, productId: string): Promise<{ error: string | null }> {
  const { supabase, userId } = await requireStaff();

  const [{ data: product }, { data: pkg }] = await Promise.all([
    supabase.from("products").select("*").eq("id", productId).single(),
    supabase.from("packages").select("*").eq("id", packageId).single(),
  ]);

  if (!product) return { error: "Product not found" };
  if (!pkg) return { error: "Package not found" };

  const { error } = await supabase
    .from("packages")
    .update({
      product_id: productId,
      description: pkg.description ?? product.customs_description,
      weight_g: pkg.weight_g ?? product.weight_g,
      length_cm: pkg.length_cm ?? product.length_cm,
      width_cm: pkg.width_cm ?? product.width_cm,
      height_cm: pkg.height_cm ?? product.height_cm,
    })
    .eq("id", packageId);

  if (error) return { error: error.message };

  await warehouseService.logReceivingEvent(supabase, packageId, userId, "UPDATED", `Linked product: ${product.name}`);

  revalidatePath("/warehouse/inventory");
  revalidatePath(`/warehouse/inventory/${packageId}`);
  return { error: null };
}

export async function findExpectedPackageByTrackingNumber(
  trackingNumber: string
): Promise<warehouseService.TrackingMatchResult | null> {
  const { supabase } = await requireStaff();
  return warehouseService.findExpectedPackageByTrackingNumber(supabase, trackingNumber);
}
