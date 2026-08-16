"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import * as shoppingService from "@/lib/services/personal-shopping";

export type { CreateShoppingRequestInput } from "@/lib/services/personal-shopping";

export async function uploadScreenshot(formData: FormData): Promise<{ url: string | null; error: string | null }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { url: null, error: "Not signed in" };

  const file = formData.get("file") as File | null;
  if (!file || file.size === 0) {
    return { url: null, error: "No file provided" };
  }

  const extension = file.name.split(".").pop() ?? "jpg";
  const path = `${user.id}/${crypto.randomUUID()}.${extension}`;

  const { error: uploadError } = await supabase.storage
    .from("shopping-request-screenshots")
    .upload(path, file, { contentType: file.type });

  if (uploadError) {
    return { url: null, error: uploadError.message };
  }

  const { data } = supabase.storage.from("shopping-request-screenshots").getPublicUrl(path);
  return { url: data.publicUrl, error: null };
}

export async function createShoppingRequest(input: shoppingService.CreateShoppingRequestInput) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { data: null, error: "Not signed in" };

  const result = await shoppingService.createShoppingRequest(supabase, user.id, input);
  if (!result.error) {
    revalidatePath("/customer/shopping-requests");
  }
  return result;
}

export async function cancelShoppingRequest(requestId: string) {
  const supabase = await createClient();
  const result = await shoppingService.cancelShoppingRequest(supabase, requestId);
  if (!result.error) {
    revalidatePath("/customer/shopping-requests");
  }
  return result;
}

export async function approveQuotation(quotationId: string) {
  const supabase = await createClient();
  const headersList = await headers();
  const origin = headersList.get("origin") ?? `https://${headersList.get("host")}`;

  const result = await shoppingService.approveQuotation(
    supabase,
    quotationId,
    `${origin}/customer/shopping-requests?payment=success`,
    `${origin}/customer/shopping-requests?payment=cancelled`
  );

  if (!result.error) {
    revalidatePath("/customer/shopping-requests");
  }
  return result;
}
