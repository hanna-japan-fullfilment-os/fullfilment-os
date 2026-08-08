/**
 * Shopify Admin API client — outbound calls, the piece flagged as
 * missing since Module 16. Unlike Japan Post/payments elsewhere in
 * this codebase, Shopify Admin API credentials are something you
 * already have (you run a Shopify store) — this is a real
 * implementation, not a permanent stub, following the same "real
 * integration with a graceful not-configured fallback" pattern as
 * src/lib/ai-advisor.ts.
 *
 * Uses the REST Admin API (not GraphQL) — simpler for the two
 * operations this needs, and REST remains fully supported for
 * fulfillment/product read operations even as Shopify pushes new app
 * development toward GraphQL.
 *
 * HONEST LIMITATION: this could not be tested against a real Shopify
 * store in the environment this was built in — no real store/access
 * token was available, and this sandbox's own network couldn't reach
 * Shopify's API to verify a call even if one were. The request/response
 * shapes below match Shopify's documented Admin API (2024-10), but "a
 * real call to a real store behaves as expected" is unconfirmed the
 * same way the partner webhook delivery is unconfirmed. Test against a
 * real development store before relying on this.
 */

const API_VERSION = "2024-10";

function getShopifyConfig(): { shopDomain: string; accessToken: string } | null {
  const shopDomain = process.env.SHOPIFY_SHOP_DOMAIN;
  const accessToken = process.env.SHOPIFY_ADMIN_API_ACCESS_TOKEN;
  if (!shopDomain || !accessToken) return null;
  return { shopDomain, accessToken };
}

function isConfigured(): boolean {
  return getShopifyConfig() !== null;
}

async function shopifyRequest<T>(path: string, init?: RequestInit): Promise<{ data: T | null; error: string | null }> {
  const config = getShopifyConfig();
  if (!config) {
    return { data: null, error: "Shopify Admin API not configured (SHOPIFY_SHOP_DOMAIN / SHOPIFY_ADMIN_API_ACCESS_TOKEN)" };
  }

  const url = `https://${config.shopDomain}/admin/api/${API_VERSION}${path}`;

  try {
    const response = await fetch(url, {
      ...init,
      headers: {
        "X-Shopify-Access-Token": config.accessToken,
        "Content-Type": "application/json",
        ...init?.headers,
      },
    });

    if (!response.ok) {
      const body = await response.text();
      return { data: null, error: `Shopify API error (${response.status}): ${body.slice(0, 500)}` };
    }

    const data = (await response.json()) as T;
    return { data, error: null };
  } catch (err) {
    return { data: null, error: err instanceof Error ? err.message : "Shopify API request failed" };
  }
}

export interface ShopifyProductSearchResult {
  productId: string;
  variantId: string;
  title: string;
  variantTitle: string;
  sku: string | null;
}

interface ShopifyProductsResponse {
  products: {
    id: number;
    title: string;
    variants: { id: number; title: string; sku: string | null }[];
  }[];
}

/**
 * Searches the connected Shopify store's product catalog by title —
 * for the Module 16 product-linking UI, so staff can find a Shopify
 * variant and link it to an internal `products` row without leaving
 * this app.
 */
export async function searchShopifyProducts(query: string): Promise<{
  results: ShopifyProductSearchResult[];
  error: string | null;
}> {
  if (!query.trim()) return { results: [], error: null };

  const { data, error } = await shopifyRequest<ShopifyProductsResponse>(
    `/products.json?title=${encodeURIComponent(query)}&limit=10`
  );

  if (error) return { results: [], error };

  const results: ShopifyProductSearchResult[] = [];
  for (const product of data?.products ?? []) {
    for (const variant of product.variants) {
      results.push({
        productId: String(product.id),
        variantId: String(variant.id),
        title: product.title,
        variantTitle: variant.title,
        sku: variant.sku,
      });
    }
  }

  return { results, error: null };
}

interface FulfillmentOrdersResponse {
  fulfillment_orders: { id: number }[];
}

/**
 * Pushes a tracking number onto a Shopify order once a shipment
 * containing that order's package(s) gets one — the other half of what
 * makes Shopify a real order source, not just an intake channel.
 * Follows Shopify's current (post-2022) fulfillment flow: look up the
 * order's fulfillment order(s), then create a fulfillment against them
 * with tracking info, rather than the older order-level fulfillment
 * endpoint Shopify has deprecated for new usage.
 */
export async function fulfillShopifyOrderWithTracking(
  shopifyOrderId: string,
  trackingNumber: string,
  trackingUrl: string,
  carrierName: string
): Promise<{ error: string | null }> {
  if (!isConfigured()) {
    return { error: "Shopify Admin API not configured — tracking not pushed" };
  }

  const { data: fulfillmentOrders, error: fetchError } = await shopifyRequest<FulfillmentOrdersResponse>(
    `/orders/${shopifyOrderId}/fulfillment_orders.json`
  );

  if (fetchError) return { error: fetchError };
  if (!fulfillmentOrders?.fulfillment_orders?.length) {
    return { error: `No fulfillment orders found for Shopify order ${shopifyOrderId}` };
  }

  const { error: createError } = await shopifyRequest("/fulfillments.json", {
    method: "POST",
    body: JSON.stringify({
      fulfillment: {
        line_items_by_fulfillment_order: fulfillmentOrders.fulfillment_orders.map((fo) => ({
          fulfillment_order_id: fo.id,
        })),
        tracking_info: {
          number: trackingNumber,
          url: trackingUrl,
          company: carrierName,
        },
        notify_customer: true,
      },
    }),
  });

  return { error: createError };
}
