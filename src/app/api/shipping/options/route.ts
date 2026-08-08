import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getShippingOptions } from "@/lib/shipping";

/**
 * GET /api/shipping/options?country=Brazil&weight=3200
 *
 * Requires a signed-in session (any role) — rates aren't sensitive, but
 * there's no reason to expose this to the open internet either. weight
 * is in grams, matching packages.weight_g elsewhere in the schema.
 */
export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const country = searchParams.get("country");
  const weightParam = searchParams.get("weight");

  if (!country || !weightParam) {
    return NextResponse.json(
      { error: "Missing required query params: country, weight (grams)" },
      { status: 400 }
    );
  }

  const weightG = Number(weightParam);
  if (!Number.isFinite(weightG) || weightG <= 0) {
    return NextResponse.json({ error: "weight must be a positive number, in grams" }, { status: 400 });
  }

  try {
    const options = await getShippingOptions(supabase, country, weightG);
    return NextResponse.json({ options });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Unknown error" },
      { status: 500 }
    );
  }
}
