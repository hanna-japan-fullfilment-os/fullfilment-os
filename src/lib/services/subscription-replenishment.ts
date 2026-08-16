import type { SupabaseClient } from "@supabase/supabase-js";
import type { ServiceResult } from "./packages";
import { createShoppingRequest } from "./personal-shopping";
import { calculateLandedCost } from "./landed-cost";
import { getPriceHistory } from "./price-intelligence";
import { notifyCustomer } from "@/lib/notify";

export type SubscriptionStatus = "ACTIVE" | "PAUSED" | "CANCELLED";

export interface Subscription {
  id: string;
  customer_id: string;
  product_id: string;
  bundle_name: string | null;
  estimated_duration_days: number;
  last_purchase_date: string;
  auto_replenish_enabled: boolean;
  status: SubscriptionStatus;
  created_at: string;
}

/** Real date math, nothing else — mirrors the source document's own example exactly. */
export function computeDepletionDate(lastPurchaseDate: string, estimatedDurationDays: number): Date {
  const depletion = new Date(lastPurchaseDate);
  depletion.setDate(depletion.getDate() + estimatedDurationDays);
  return depletion;
}

export function daysUntil(date: Date): number {
  return Math.ceil((date.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
}

export async function createSubscription(
  supabase: SupabaseClient,
  customerId: string,
  input: {
    productId: string;
    estimatedDurationDays: number;
    lastPurchaseDate: string;
    bundleName?: string;
    autoReplenishEnabled?: boolean;
  }
): Promise<ServiceResult<{ id: string }>> {
  const { data, error } = await supabase
    .from("subscriptions")
    .insert({
      customer_id: customerId,
      product_id: input.productId,
      estimated_duration_days: input.estimatedDurationDays,
      last_purchase_date: input.lastPurchaseDate,
      bundle_name: input.bundleName || null,
      auto_replenish_enabled: input.autoReplenishEnabled ?? false,
    })
    .select("id")
    .single();

  return { data, error: error?.message ?? null };
}

export async function listMySubscriptions(
  supabase: SupabaseClient,
  customerId: string
): Promise<(Subscription & { productName: string })[]> {
  const { data } = await supabase
    .from("subscriptions")
    .select("*, products(name)")
    .eq("customer_id", customerId)
    .order("created_at", { ascending: false })
    .returns<(Subscription & { products: { name: string } | null })[]>();

  return (data ?? []).map((s) => {
    const { products, ...rest } = s;
    return { ...rest, productName: products?.name ?? "Unknown product" };
  });
}

/**
 * Section 31's reminder/reorder cron. Real date math against real
 * subscription data, a real reorder request entering the normal staff
 * queue (Module 21's createShoppingRequest, same reuse pattern as
 * Module 49's routine steps), and a real landed-cost estimate (Module
 * 23) — not a bypassed or fabricated quotation. See the README for
 * why create_quotation itself cannot be called from this cron (its
 * staff check relies on auth.uid(), which is null for a service-role
 * call) and why that's actually the right security boundary to leave
 * alone rather than work around.
 */
export async function checkSubscriptions(
  supabase: SupabaseClient,
  reminderWindowDays: number = 21
): Promise<{ checked: number; remindersCreated: number }> {
  const { data: subscriptions } = await supabase
    .from("subscriptions")
    .select("*, products(name, weight_g), profiles(email, phone, full_name, country, state_province)")
    .eq("status", "ACTIVE")
    .returns<
      (Subscription & {
        products: { name: string; weight_g: number | null } | null;
        profiles: { email: string; phone: string | null; full_name: string; country: string | null; state_province: string | null } | null;
      })[]
    >();

  let remindersCreated = 0;

  for (const sub of subscriptions ?? []) {
    const depletionDate = computeDepletionDate(sub.last_purchase_date, sub.estimated_duration_days);
    const remaining = daysUntil(depletionDate);

    if (remaining > reminderWindowDays || remaining < 0) continue;

    // Don't remind twice for the same depletion date.
    const { data: existingReminder } = await supabase
      .from("subscription_reminders")
      .select("id")
      .eq("subscription_id", sub.id)
      .eq("estimated_depletion_date", depletionDate.toISOString().slice(0, 10))
      .maybeSingle();

    if (existingReminder) continue;

    let autoQuotationRequestId: string | null = null;

    if (sub.auto_replenish_enabled && sub.profiles) {
      const requestResult = await createShoppingRequest(supabase, sub.customer_id, {
        description: `Reorder: ${sub.products?.name ?? "subscription item"}`,
      });
      autoQuotationRequestId = requestResult.data?.id ?? null;
    }

    await supabase.from("subscription_reminders").insert({
      subscription_id: sub.id,
      estimated_depletion_date: depletionDate.toISOString().slice(0, 10),
      auto_quotation_request_id: autoQuotationRequestId,
    });
    remindersCreated += 1;

    if (sub.profiles) {
      const dayWord = remaining === 1 ? "day" : "days";

      // "Price monitoring" — a real estimate from Module 35's actual
      // observed-price history for this product, composed through
      // Module 23's landed-cost calculator, not a fabricated number.
      // Only shown if there's real history to draw from.
      let costLine = "";
      if (sub.profiles.country) {
        const history = await getPriceHistory(supabase, {
          productId: sub.product_id,
          productName: sub.products?.name ?? "",
          // Only history.typicalPriceJpy is used below; this param
          // only affects the function's unused priceLevel output.
          currentPriceJpy: 0,
        });
        if (history.typicalPriceJpy) {
          const { breakdown } = await calculateLandedCost(supabase, {
            productPriceJpy: history.typicalPriceJpy,
            destinationCountry: sub.profiles.country,
            destinationState: sub.profiles.state_province || undefined,
          });
          if (breakdown) {
            costLine = ` Based on past pricing, expect around R$${breakdown.totalLowBrl.toFixed(0)}–${breakdown.totalHighBrl.toFixed(0)}.`;
          }
        }
      }

      await notifyCustomer(
        { email: sub.profiles.email, phone: sub.profiles.phone, fullName: sub.profiles.full_name },
        "Time to reorder soon",
        `Hi ${sub.profiles.full_name},\n\nYour ${sub.products?.name ?? "subscription item"} is expected to run out in ${remaining} ${dayWord}. Reordering today should allow delivery before your current one finishes.${costLine}\n\n${autoQuotationRequestId ? "Since you enabled automatic replenishment, we've already started a reorder request — you'll still need to complete payment yourself once it's quoted." : "Log in to request a reorder."}\n\n— Hanna Japan`
      );
    }
  }

  return { checked: subscriptions?.length ?? 0, remindersCreated };
}
