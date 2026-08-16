import type { SupabaseClient } from "@supabase/supabase-js";

export interface TrendingProduct {
  productId: string;
  name: string;
  requestCount: number;
}

/**
 * Section 9's "Trending in Japan" — but computed from what Hanna's own
 * customers have actually requested recently, not a fabricated trend
 * feed. This build has no access to real Japanese marketplace sales
 * data, so rather than invent numbers, this reflects genuine internal
 * signal: which catalog products appear most often across packages
 * received in the last N days. Small-scale early on (few customers
 * means few data points), but honest — and it gets more meaningful as
 * the platform grows, which a fabricated feed never would.
 */
export async function getTrendingProducts(
  supabase: SupabaseClient,
  days = 30,
  limit = 10
): Promise<TrendingProduct[]> {
  const since = new Date();
  since.setDate(since.getDate() - days);

  const { data } = await supabase
    .from("packages")
    .select("product_id, products(id, name)")
    .not("product_id", "is", null)
    .gte("created_at", since.toISOString());

  if (!data) return [];

  const counts = new Map<string, { name: string; count: number }>();

  for (const row of data) {
    const product = row.products as unknown as { id: string; name: string } | null;
    if (!product) continue;

    const existing = counts.get(product.id);
    if (existing) {
      existing.count += 1;
    } else {
      counts.set(product.id, { name: product.name, count: 1 });
    }
  }

  return Array.from(counts.entries())
    .map(([productId, v]) => ({ productId, name: v.name, requestCount: v.count }))
    .sort((a, b) => b.requestCount - a.requestCount)
    .slice(0, limit);
}
