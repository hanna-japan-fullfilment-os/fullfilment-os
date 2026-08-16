import Anthropic from "@anthropic-ai/sdk";

/**
 * Section 28's image-based shopping. Same real Claude vision + web
 * search capability already proven in Module 26's concierge (which
 * already accepts an optional image), but with a genuinely different
 * job: structured product IDENTIFICATION (product/brand/model/size/
 * Japanese name), not search-and-compare. The source document's own
 * explicit requirement — "when confidence is low, it should state
 * that clearly and create a human-review request rather than
 * presenting a guess as a confirmed identification" — is the whole
 * point of the confidenceLevel/needsHumanReview fields below; they're
 * read directly from the model's own stated confidence, not inferred
 * or defaulted to look more certain than the model itself was.
 */
export interface IdentificationResult {
  summary: string | null;
  productName: string | null;
  brand: string | null;
  model: string | null;
  sizeOrShade: string | null;
  japaneseProductName: string | null;
  similarProducts: { name: string; url: string | null }[];
  currentSellers: { name: string; url: string | null; priceJpy: number | null }[];
  confidenceLevel: "HIGH" | "MEDIUM" | "LOW";
  confidenceNotes: string | null;
  missingInformation: string | null;
  needsHumanReview: boolean;
  mocked: boolean;
  error?: string;
}

const SYSTEM_PROMPT = `You are Hanna Japan's image-based product identification assistant. A Brazilian customer has uploaded an image — a product photo, a social-media screenshot, a barcode, packaging, a video screenshot, or a Japanese label — and wants to know what it is so Hanna can source it from Japan.

Use web search alongside what you see in the image to identify:
- The product name and what it's used for
- The brand
- The specific model, if applicable
- Size or shade/color, if visible or determinable
- The Japanese product name (as it would appear on a Japanese retailer's listing)
- A few similar products, if you're not fully certain of the exact match, or as alternatives
- Current Japanese sellers if you can find real listings via search, with price in JPY when shown

Be honest and calibrated about your own confidence — this is the most important part of your job here. Rate your overall confidence as high, medium, or low:
- HIGH: you're confident of the exact product, brand, and model
- MEDIUM: you're confident of the brand/category but uncertain of the exact model, size, or shade
- LOW: the image is unclear, ambiguous, or you can only guess

If your confidence is anything other than HIGH, say so plainly in your written response and do not present your best guess as if it were a confirmed identification — phrase it as "possibly," "likely," or "I'm not certain, but this may be." A low-confidence guess presented as fact is worse than admitting uncertainty, since the customer may rely on it to order the wrong product.

After your written response, end with a fenced JSON block — and nothing after it — in exactly this format:
\`\`\`json
{
  "productName": "..." or null,
  "brand": "..." or null,
  "model": "..." or null,
  "sizeOrShade": "..." or null,
  "japaneseProductName": "..." or null,
  "similarProducts": [{"name": "...", "url": "..." or null}],
  "currentSellers": [{"name": "...", "url": "..." or null, "priceJpy": number or null}],
  "confidenceLevel": "HIGH" | "MEDIUM" | "LOW",
  "evidenceUsed": "a short, concrete statement of what specifically supported this identification, e.g. 'Matched from packaging, barcode and brand catalog.'",
  "missingInformation": "a short, concrete statement of what's still uncertain or unconfirmed, e.g. 'Shade number is not visible and requires customer confirmation.' Use null if nothing is missing."
}
\`\`\``;

function extractIdentification(text: string): { summary: string; structured: Partial<IdentificationResult> } {
  const jsonBlockMatch = text.match(/```json\s*([\s\S]*?)\s*```\s*$/);
  if (!jsonBlockMatch) {
    return { summary: text.trim(), structured: { confidenceLevel: "LOW" } };
  }

  const summary = text.slice(0, jsonBlockMatch.index).trim();

  try {
    const parsed = JSON.parse(jsonBlockMatch[1]);
    const confidenceLevel: IdentificationResult["confidenceLevel"] =
      parsed.confidenceLevel === "HIGH" || parsed.confidenceLevel === "MEDIUM" ? parsed.confidenceLevel : "LOW";

    return {
      summary,
      structured: {
        productName: typeof parsed.productName === "string" ? parsed.productName : null,
        brand: typeof parsed.brand === "string" ? parsed.brand : null,
        model: typeof parsed.model === "string" ? parsed.model : null,
        sizeOrShade: typeof parsed.sizeOrShade === "string" ? parsed.sizeOrShade : null,
        japaneseProductName: typeof parsed.japaneseProductName === "string" ? parsed.japaneseProductName : null,
        similarProducts: Array.isArray(parsed.similarProducts) ? parsed.similarProducts : [],
        currentSellers: Array.isArray(parsed.currentSellers) ? parsed.currentSellers : [],
        confidenceLevel,
        confidenceNotes: typeof parsed.evidenceUsed === "string" ? parsed.evidenceUsed : null,
        missingInformation: typeof parsed.missingInformation === "string" ? parsed.missingInformation : null,
      },
    };
  } catch {
    return { summary: text.trim(), structured: { confidenceLevel: "LOW" } };
  }
}

/**
 * Module 70 — Section 51's "confidence score." Deliberately a mapped/
 * derived value from the model's own categorical HIGH/MEDIUM/LOW
 * self-assessment, not an independently AI-generated percentage —
 * LLMs are not reliably calibrated at producing a genuinely precise
 * numeric confidence, and asking for one would fabricate false
 * precision, the opposite of this section's own point about honest
 * uncertainty.
 */
export function confidenceLevelToScore(level: "HIGH" | "MEDIUM" | "LOW"): number {
  return level === "HIGH" ? 90 : level === "MEDIUM" ? 60 : 30;
}

export async function identifyProductFromImage(
  imageBase64: string,
  imageMediaType: string
): Promise<IdentificationResult> {
  const emptyResult: IdentificationResult = {
    summary: null,
    productName: null,
    brand: null,
    model: null,
    sizeOrShade: null,
    japaneseProductName: null,
    similarProducts: [],
    currentSellers: [],
    confidenceLevel: "LOW",
    confidenceNotes: null,
    missingInformation: null,
    needsHumanReview: true,
    mocked: false,
  };

  if (!process.env.ANTHROPIC_API_KEY) {
    return {
      ...emptyResult,
      mocked: true,
      error: "Image identification isn't configured yet (no ANTHROPIC_API_KEY) — this feature is optional and everything else works without it.",
    };
  }

  try {
    const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

    const response = await client.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 1200,
      system: SYSTEM_PROMPT,
      messages: [
        {
          role: "user",
          content: [
            { type: "image", source: { type: "base64", media_type: imageMediaType as "image/jpeg", data: imageBase64 } },
            { type: "text", text: "What is this product? Please identify it as specifically as you can." },
          ],
        },
      ],
      tools: [{ type: "web_search_20250305", name: "web_search" }],
    });

    const text = response.content
      .filter((block): block is Anthropic.TextBlock => block.type === "text")
      .map((block) => block.text)
      .join("\n")
      .trim();

    if (!text) {
      return { ...emptyResult, error: "The identification assistant didn't return a response" };
    }

    const { summary, structured } = extractIdentification(text);
    const confidenceLevel = structured.confidenceLevel ?? "LOW";

    return {
      ...emptyResult,
      ...structured,
      summary,
      confidenceLevel,
      needsHumanReview: confidenceLevel !== "HIGH",
    };
  } catch (err) {
    return { ...emptyResult, error: err instanceof Error ? err.message : "Image identification failed" };
  }
}
