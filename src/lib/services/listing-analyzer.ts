import Anthropic from "@anthropic-ai/sdk";

/**
 * Section 13's auction/second-hand marketplace assistant. Same real
 * integration as the AI concierge (Module 26) — Claude with web
 * search — not a stub, for the same reason: an Anthropic API key is
 * self-serve, no business partnership needed to make this genuinely
 * work. Customers rarely read Japanese, so this exists specifically
 * to translate a Mercari/Yahoo Auctions/Rakuma listing and flag the
 * exact risky phrasing patterns the source document names — not a
 * generic "summarize this page" tool.
 */
export interface ListingAnalysis {
  translatedSummary: string | null;
  condition: string | null;
  redFlags: string[];
  sellerRestrictions: string | null;
  cancellationRules: string | null;
  domesticShippingJpy: number | null;
  auctionTimeRemaining: string | null;
  returnsAccepted: boolean | null;
  authenticityConcerns: string | null;
  mocked: boolean;
  error?: string;
}

const SYSTEM_PROMPT = `You are Hanna Japan's second-hand marketplace assistant, helping a Brazilian customer who does not read Japanese safely evaluate a Mercari, Yahoo Auctions, or Rakuma listing.

The customer will give you either a listing URL, pasted listing text (often in Japanese), or both. If given a URL, use web search to find and read the actual listing. Translate the key details into clear Portuguese-friendly plain language (write your response in Portuguese) and evaluate it for risk.

Specifically identify, if present:
- Condition: new, used, or explicitly described as junk/for-parts
- Visible scratches, missing parts, smoke or pet exposure mentioned in the description
- Whether the listing photos plausibly show the actual product, or appear to be generic/stock images
- Seller restrictions (e.g. won't ship overseas, requires a Japanese address, buyer must arrange own forwarding)
- Cancellation rules
- Domestic (within-Japan) shipping cost if stated
- Remaining auction/listing time if it's an auction
- Whether returns are accepted
- Potential authenticity concerns

Watch specifically for these common risky Japanese listing expressions and flag them by name if you see them (translated), since they signal the seller is pre-disclaiming responsibility for a problem: "no claims, no returns" (ノークレーム・ノーリターン), "for parts" (ジャンク), "operation not confirmed" (動作未確認), "please judge from the photos" (写真にてご判断ください), "stored at home" (自宅保管), "there may be overlooked damage" (見落としがあるかもしれません).

Be honest about uncertainty — if the listing text wasn't available or a web search didn't turn up the actual page, say so plainly rather than guessing at details you don't have.

After your Portuguese-language summary, end your response with a fenced JSON code block — and nothing after it — in exactly this format:
\`\`\`json
{
  "condition": "used" | "new" | "for parts" | null,
  "redFlags": ["short phrase describing each concern found"],
  "sellerRestrictions": "string or null",
  "cancellationRules": "string or null",
  "domesticShippingJpy": number or null,
  "auctionTimeRemaining": "string or null",
  "returnsAccepted": true | false | null,
  "authenticityConcerns": "string or null"
}
\`\`\``;

function extractAnalysis(text: string): { summary: string; structured: Partial<ListingAnalysis> } {
  const jsonBlockMatch = text.match(/```json\s*([\s\S]*?)\s*```\s*$/);
  if (!jsonBlockMatch) {
    return { summary: text.trim(), structured: {} };
  }

  const summary = text.slice(0, jsonBlockMatch.index).trim();

  try {
    const parsed = JSON.parse(jsonBlockMatch[1]);
    return {
      summary,
      structured: {
        condition: typeof parsed.condition === "string" ? parsed.condition : null,
        redFlags: Array.isArray(parsed.redFlags) ? parsed.redFlags.filter((f: unknown) => typeof f === "string") : [],
        sellerRestrictions: typeof parsed.sellerRestrictions === "string" ? parsed.sellerRestrictions : null,
        cancellationRules: typeof parsed.cancellationRules === "string" ? parsed.cancellationRules : null,
        domesticShippingJpy: typeof parsed.domesticShippingJpy === "number" ? parsed.domesticShippingJpy : null,
        auctionTimeRemaining: typeof parsed.auctionTimeRemaining === "string" ? parsed.auctionTimeRemaining : null,
        returnsAccepted: typeof parsed.returnsAccepted === "boolean" ? parsed.returnsAccepted : null,
        authenticityConcerns: typeof parsed.authenticityConcerns === "string" ? parsed.authenticityConcerns : null,
      },
    };
  } catch {
    return { summary: text.trim(), structured: {} };
  }
}

export async function analyzeListing(listingUrl?: string, listingText?: string): Promise<ListingAnalysis> {
  const emptyResult: ListingAnalysis = {
    translatedSummary: null,
    condition: null,
    redFlags: [],
    sellerRestrictions: null,
    cancellationRules: null,
    domesticShippingJpy: null,
    auctionTimeRemaining: null,
    returnsAccepted: null,
    authenticityConcerns: null,
    mocked: false,
  };

  if (!listingUrl && !listingText) {
    return { ...emptyResult, error: "Provide a listing URL or paste the listing text" };
  }

  if (!process.env.ANTHROPIC_API_KEY) {
    return {
      ...emptyResult,
      mocked: true,
      error: "The listing assistant isn't configured yet (no ANTHROPIC_API_KEY) — this feature is optional and everything else works without it.",
    };
  }

  const userMessage = [
    listingUrl ? `Listing URL: ${listingUrl}` : null,
    listingText ? `Listing text:\n${listingText}` : null,
  ]
    .filter(Boolean)
    .join("\n\n");

  try {
    const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

    const response = await client.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 1200,
      system: SYSTEM_PROMPT,
      messages: [{ role: "user", content: userMessage }],
      tools: listingUrl ? [{ type: "web_search_20250305", name: "web_search" }] : undefined,
    });

    const text = response.content
      .filter((block): block is Anthropic.TextBlock => block.type === "text")
      .map((block) => block.text)
      .join("\n")
      .trim();

    if (!text) {
      return { ...emptyResult, error: "The listing assistant didn't return a response" };
    }

    const { summary, structured } = extractAnalysis(text);
    return { ...emptyResult, ...structured, translatedSummary: summary };
  } catch (err) {
    return { ...emptyResult, error: err instanceof Error ? err.message : "Listing analysis failed" };
  }
}
