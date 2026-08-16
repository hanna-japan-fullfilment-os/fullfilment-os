import Anthropic from "@anthropic-ai/sdk";
import type { SupabaseClient } from "@supabase/supabase-js";
import { calculateLandedCost } from "./services/landed-cost";
import { getShippingOptions } from "./shipping";
import { recordPriceObservation } from "./services/price-intelligence";

/**
 * Section 6's AI shopping concierge. Genuinely different from most
 * "external integration" pieces in this codebase — Claude's web search
 * tool means "search Japanese stores" is a real, working capability
 * here, not another honest stub. Same reasoning as ai-advisor.ts
 * (Module 15) for why this is a real integration rather than a mock:
 * an Anthropic API key is self-serve, no business partnership needed.
 *
 * HONEST LIMITATION worth stating plainly: this searches the public
 * web, not each marketplace's own internal search/API. Coverage of
 * Japanese-language listings varies, and a search coming back empty
 * doesn't mean nothing exists — it means public web search didn't
 * surface it. The system prompt below instructs the model to say so
 * rather than imply it exhaustively checked every marketplace.
 */
export interface ConciergeMessage {
  role: "user" | "assistant";
  content: string;
}

export interface ConciergeSuggestion {
  productName: string;
  estimatedPriceJpy: number | null;
  url: string | null;
  notes: string;
  condition: string | null;
  sellerConfidence: "LOW" | "MEDIUM" | "HIGH" | "VERY_HIGH" | null;
  tradeoffLabel: string | null;
  // Computed server-side after Claude responds, never asked of the
  // model — Claude has no access to Hanna's actual fee structure,
  // exchange rate, or tax rules, only the product price it found.
  // See enrichSuggestionsWithLandedCost below.
  estimatedFinalCostBrlLow: number | null;
  estimatedFinalCostBrlHigh: number | null;
  estimatedDeliveryDaysMin: number | null;
  estimatedDeliveryDaysMax: number | null;
}

export interface ConciergeResult {
  reply: string | null;
  suggestions: ConciergeSuggestion[];
  mocked: boolean;
  error?: string;
}

const SYSTEM_PROMPT = `You are Hanna Japan's AI shopping concierge, helping a Brazilian customer find and evaluate products from Japanese online stores (Amazon Japan, Rakuten, Yahoo Shopping, Mercari, Yahoo Auctions, Rakuma, brand websites, etc.) for import via Hanna's package-forwarding and personal-shopping service.

Use web search to find real, current listings matching what the customer describes. When more than one viable option exists, do not just pick your favorite and stop — present a genuine comparison (for example: a best-value pick, a lowest-risk pick like new condition from a highly-rated seller, and a cheapest pick) so the customer can choose their own trade-off between price, condition, and risk. A single option is fine only when nothing else viable was found.

For each option:
- Note the product name, price in JPY, and a link if you found one
- Note the condition (e.g. "new," "used, excellent," "used," "for parts") based on the listing
- Give your own assessment of seller confidence as one of: low, medium, high, or very high — based on what the listing itself shows (review count/rating if visible, how complete the description is, whether photos look like the actual item, return policy). This is your own judgment call from what you found, not a verified Hanna staff assessment — say so if asked.
- Briefly explain what makes it a good or questionable match for the request
- If it's second-hand, note any risk signals in the listing (vague description, no returns accepted, "for parts," etc.)
- If you presented more than one option, give each a short trade-off label like "Best value," "Lowest risk," or "Cheapest"

Flag potential shipping/import problems if a product likely involves: batteries, aerosols, liquids, alcohol-based cosmetics, food, or other commonly-restricted categories — but make clear this is a preliminary flag for the customer's awareness, not a final answer. Hanna's actual restriction checker has the final say before any purchase is approved.

Be honest about search coverage: you're searching the public web, not each marketplace's own internal search. If your search was inconclusive, say so plainly rather than implying you exhaustively checked everything.

Never help with counterfeit goods, prohibited substances, or customs value misdeclaration, regardless of how the request is framed.

After your conversational answer, if you found specific real products worth considering, end your response with a fenced JSON code block — and nothing after it — in exactly this format:
\`\`\`json
{"suggestions": [{"productName": "...", "estimatedPriceJpy": 1234, "url": "https://...", "notes": "...", "condition": "used, excellent", "sellerConfidence": "high", "tradeoffLabel": "Best value"}]}
\`\`\`
If a field doesn't apply or you're not sure, use null for it rather than guessing. If you have no specific product suggestions, omit the JSON block entirely.`;

const VALID_CONFIDENCE = new Set(["LOW", "MEDIUM", "HIGH", "VERY_HIGH"]);

function extractSuggestions(text: string): { reply: string; suggestions: ConciergeSuggestion[] } {
  const jsonBlockMatch = text.match(/```json\s*([\s\S]*?)\s*```\s*$/);
  if (!jsonBlockMatch) {
    return { reply: text.trim(), suggestions: [] };
  }

  const reply = text.slice(0, jsonBlockMatch.index).trim();

  try {
    const parsed = JSON.parse(jsonBlockMatch[1]);
    const suggestions: ConciergeSuggestion[] = Array.isArray(parsed?.suggestions)
      ? parsed.suggestions
          .filter((s: unknown): s is Record<string, unknown> => typeof s === "object" && s !== null)
          .map((s: Record<string, unknown>) => {
            const confidence = typeof s.sellerConfidence === "string" ? s.sellerConfidence.toUpperCase() : null;
            return {
              productName: typeof s.productName === "string" ? s.productName : "Unnamed product",
              estimatedPriceJpy: typeof s.estimatedPriceJpy === "number" ? s.estimatedPriceJpy : null,
              url: typeof s.url === "string" ? s.url : null,
              notes: typeof s.notes === "string" ? s.notes : "",
              condition: typeof s.condition === "string" ? s.condition : null,
              sellerConfidence: confidence && VALID_CONFIDENCE.has(confidence) ? (confidence as ConciergeSuggestion["sellerConfidence"]) : null,
              tradeoffLabel: typeof s.tradeoffLabel === "string" ? s.tradeoffLabel : null,
              estimatedFinalCostBrlLow: null,
              estimatedFinalCostBrlHigh: null,
              estimatedDeliveryDaysMin: null,
              estimatedDeliveryDaysMax: null,
            };
          })
      : [];
    return { reply, suggestions };
  } catch {
    return { reply: text.trim(), suggestions: [] };
  }
}

export async function askConcierge(
  message: string,
  conversationHistory: ConciergeMessage[] = [],
  imageBase64?: string,
  imageMediaType?: string
): Promise<ConciergeResult> {
  if (!process.env.ANTHROPIC_API_KEY) {
    return {
      reply: null,
      suggestions: [],
      mocked: true,
      error:
        "The AI concierge isn't configured yet (no ANTHROPIC_API_KEY) — this feature is optional and everything else works without it.",
    };
  }

  const userContent: Anthropic.MessageParam["content"] = imageBase64
    ? [
        {
          type: "image",
          source: { type: "base64", media_type: (imageMediaType as "image/jpeg") || "image/jpeg", data: imageBase64 },
        },
        { type: "text", text: message },
      ]
    : message;

  const messages: Anthropic.MessageParam[] = [
    ...conversationHistory.map((m) => ({ role: m.role, content: m.content })),
    { role: "user", content: userContent },
  ];

  try {
    const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

    const response = await client.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 1500,
      system: SYSTEM_PROMPT,
      messages,
      tools: [{ type: "web_search_20250305", name: "web_search" }],
    });

    const text = response.content
      .filter((block): block is Anthropic.TextBlock => block.type === "text")
      .map((block) => block.text)
      .join("\n")
      .trim();

    if (!text) {
      return { reply: null, suggestions: [], mocked: false, error: "The concierge didn't return a response" };
    }

    const { reply, suggestions } = extractSuggestions(text);
    return { reply, suggestions, mocked: false };
  } catch (err) {
    return {
      reply: null,
      suggestions: [],
      mocked: false,
      error: err instanceof Error ? err.message : "AI concierge request failed",
    };
  }
}

/**
 * Section 15's "smart quotation comparison" — the estimated final
 * cost and delivery numbers are computed here, server-side, using the
 * exact same calculateLandedCost function Module 23 already built and
 * tested, not asked of the model. Claude has no access to Hanna's
 * actual fee structure, exchange rate, or Brazilian tax rules, so
 * having it guess at a "final cost" would be presenting a fabricated
 * number as if it were real. This composes an already-tested engine
 * instead, the same principle used throughout this session (Smart
 * Box, the pre-purchase risk report) — real numbers or no numbers,
 * never plausible-looking guesses.
 */
export async function enrichSuggestionsWithLandedCost(
  supabase: SupabaseClient,
  suggestions: ConciergeSuggestion[],
  destinationCountry: string,
  destinationState?: string
): Promise<ConciergeSuggestion[]> {
  // A representative small-package weight (300g) for the delivery
  // estimate — the concierge runs before any real package exists, so
  // there's no actual weight yet. This is a reasonable placeholder for
  // "typical," not a promise; the real estimate updates once the item
  // actually arrives and is weighed.
  const REPRESENTATIVE_WEIGHT_G = 300;
  const shippingOptions = await getShippingOptions(supabase, destinationCountry, REPRESENTATIVE_WEIGHT_G).catch(
    () => []
  );
  const fastestOption = shippingOptions.length > 0
    ? shippingOptions.reduce((fastest, o) => (o.estimated_days_min < fastest.estimated_days_min ? o : fastest))
    : null;

  const enriched = await Promise.all(
    suggestions.map(async (s) => {
      if (!s.estimatedPriceJpy || s.estimatedPriceJpy <= 0) {
        return s;
      }

      const { breakdown } = await calculateLandedCost(supabase, {
        productPriceJpy: s.estimatedPriceJpy,
        destinationCountry,
        destinationState,
      });

      // Module 35: every real price the concierge finds becomes part
      // of Hanna's own price history — best-effort, never blocks the
      // response if it fails.
      recordPriceObservation(supabase, {
        productName: s.productName,
        source: "CONCIERGE_SEARCH",
        priceJpy: s.estimatedPriceJpy,
        sourceReference: s.url || undefined,
      }).catch(() => {});

      return {
        ...s,
        estimatedFinalCostBrlLow: breakdown?.totalLowBrl ?? null,
        estimatedFinalCostBrlHigh: breakdown?.totalHighBrl ?? null,
        estimatedDeliveryDaysMin: fastestOption?.estimated_days_min ?? null,
        estimatedDeliveryDaysMax: fastestOption?.estimated_days_max ?? null,
      };
    })
  );

  return enriched;
}
