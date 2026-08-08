"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export async function setWarehouseAccountStatus(
  userId: string,
  status: "ACTIVE" | "DISABLED"
) {
  const supabase = await createClient();

  // RLS ("warehouse_accounts: admin update status") enforces that only an
  // ADMIN can actually perform this update — a non-admin caller's request
  // is rejected at the database, not just hidden in the UI.
  const { error } = await supabase
    .from("warehouse_accounts")
    .update({ status })
    .eq("user_id", userId);

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/admin/warehouse-accounts");
  return { error: null };
}

export async function regenerateCode(userId: string) {
  const supabase = await createClient();

  const { data, error } = await supabase.rpc("regenerate_warehouse_code", {
    target_user_id: userId,
  });

  if (error) {
    return { error: error.message, newCode: null };
  }

  revalidatePath("/admin/warehouse-accounts");
  return { error: null, newCode: data as string };
}
