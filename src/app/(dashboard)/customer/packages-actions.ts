"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createTrackingPackage, cancelExpectedPackage } from "@/lib/services/packages";

// Both this Server Action and POST /api/v1/packages call
// createTrackingPackage — same validation, same RLS-backed insert,
// same behavior regardless of whether the caller is this web form, the
// iOS app, or anything else hitting the public API directly.
export async function addTrackingNumber(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const trackingNumber = String(formData.get("tracking_number") ?? "").trim();
  const merchant = String(formData.get("merchant") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const expectedArrivalDate = String(formData.get("expected_arrival_date") ?? "").trim();

  const { error } = await createTrackingPackage(supabase, user.id, {
    trackingNumber,
    merchant,
    description,
    expectedArrivalDate,
  });

  if (error) {
    redirect(`/customer/packages/new?error=${encodeURIComponent(error)}`);
  }

  revalidatePath("/customer");
  revalidatePath("/customer/packages");
  redirect("/customer/packages");
}

export async function cancelIncomingPackage(packageId: string) {
  const supabase = await createClient();

  const { error } = await cancelExpectedPackage(supabase, packageId);
  if (error) {
    return { error };
  }

  revalidatePath("/customer");
  revalidatePath("/customer/packages");
  return { error: null };
}
