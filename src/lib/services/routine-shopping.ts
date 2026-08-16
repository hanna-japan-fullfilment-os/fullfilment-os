import type { SupabaseClient } from "@supabase/supabase-js";
import type { ServiceResult } from "./packages";
import { createShoppingRequest } from "./personal-shopping";

export interface RoutineTemplate {
  id: string;
  name: string;
  description: string | null;
  category: string | null;
}

export interface RoutineTemplateStep {
  id: string;
  template_id: string;
  step_order: number;
  step_name: string;
  suggested_product_id: string | null;
  notes: string | null;
}

export interface CustomerRoutine {
  id: string;
  customer_id: string;
  template_id: string | null;
  name: string;
  created_at: string;
}

export async function listRoutineTemplates(
  supabase: SupabaseClient
): Promise<(RoutineTemplate & { steps: RoutineTemplateStep[] })[]> {
  const { data: templates } = await supabase.from("routine_templates").select("*").returns<RoutineTemplate[]>();
  if (!templates) return [];

  const { data: steps } = await supabase
    .from("routine_template_steps")
    .select("*")
    .order("step_order", { ascending: true })
    .returns<RoutineTemplateStep[]>();

  return templates.map((t) => ({ ...t, steps: (steps ?? []).filter((s) => s.template_id === t.id) }));
}

/**
 * Section 30's "Hanna would source the products... send the complete
 * routine" — each step becomes an ordinary personal_shopping_request
 * through Module 21's existing createShoppingRequest, tagged with
 * which routine and step it belongs to. This is deliberately not a
 * parallel request pipeline; a routine request goes through the exact
 * same quote/approve/purchase flow as any other, and shows up in the
 * same staff queue.
 */
export async function startRoutineFromTemplate(
  supabase: SupabaseClient,
  customerId: string,
  templateId: string,
  routineName: string
): Promise<ServiceResult<{ routineId: string }>> {
  const { data: routine, error: routineError } = await supabase
    .from("customer_routines")
    .insert({ customer_id: customerId, template_id: templateId, name: routineName })
    .select("id")
    .single();

  if (routineError || !routine) {
    return { data: null, error: routineError?.message ?? "Failed to start routine" };
  }

  const { data: steps } = await supabase
    .from("routine_template_steps")
    .select("*, products(name)")
    .eq("template_id", templateId)
    .order("step_order", { ascending: true })
    .returns<(RoutineTemplateStep & { products: { name: string } | null })[]>();

  for (const step of steps ?? []) {
    const description = step.products?.name ? `${step.step_name}: ${step.products.name}` : `${step.step_name} (${step.notes ?? "any suitable product"})`;

    const { error } = await createShoppingRequest(supabase, customerId, {
      description,
      routineId: routine.id,
      routineStepOrder: step.step_order,
      routineStepName: step.step_name,
    });

    if (error) {
      return { data: { routineId: routine.id }, error: `Routine started, but step "${step.step_name}" failed: ${error}` };
    }
  }

  return { data: { routineId: routine.id }, error: null };
}

export interface RoutineRequestSummary {
  id: string;
  routine_step_order: number | null;
  routine_step_name: string | null;
  description: string;
  status: string;
  approvedTotalBrl: number | null;
}

export interface RoutineDetail {
  routine: CustomerRoutine | null;
  requests: RoutineRequestSummary[];
  totalLandedCostBrl: number;
  allApproved: boolean;
}

/**
 * "Calculate the total landed cost" — summed directly from each
 * step's own approved quotation (Module 21/41's real
 * estimated_total_brl), not re-estimated. Only counts steps that
 * actually have an approved quotation; totalLandedCostBrl is
 * therefore a running total, not a promise the routine is fully
 * costed until allApproved is true.
 */
export async function getRoutineDetail(supabase: SupabaseClient, routineId: string): Promise<RoutineDetail> {
  const { data: routine } = await supabase.from("customer_routines").select("*").eq("id", routineId).single<CustomerRoutine>();

  const { data: requests } = await supabase
    .from("personal_shopping_requests")
    .select("id, routine_step_order, routine_step_name, description, status, quotations(estimated_total_brl, approved_at)")
    .eq("routine_id", routineId)
    .order("routine_step_order", { ascending: true })
    .returns<
      {
        id: string;
        routine_step_order: number | null;
        routine_step_name: string | null;
        description: string;
        status: string;
        quotations: { estimated_total_brl: number; approved_at: string | null }[];
      }[]
    >();

  const summaries: RoutineRequestSummary[] = (requests ?? []).map((r) => {
    const approvedQuote = r.quotations.find((q) => q.approved_at);
    return {
      id: r.id,
      routine_step_order: r.routine_step_order,
      routine_step_name: r.routine_step_name,
      description: r.description,
      status: r.status,
      approvedTotalBrl: approvedQuote?.estimated_total_brl ?? null,
    };
  });

  const totalLandedCostBrl = summaries.reduce((sum, s) => sum + (s.approvedTotalBrl ?? 0), 0);
  const allApproved = summaries.length > 0 && summaries.every((s) => s.approvedTotalBrl !== null);

  return { routine: routine ?? null, requests: summaries, totalLandedCostBrl, allApproved };
}

export async function listMyRoutines(supabase: SupabaseClient, customerId: string): Promise<CustomerRoutine[]> {
  const { data } = await supabase
    .from("customer_routines")
    .select("*")
    .eq("customer_id", customerId)
    .order("created_at", { ascending: false })
    .returns<CustomerRoutine[]>();

  return data ?? [];
}

export interface RoutineCompatibilityIssue {
  stepName: string;
  productName: string;
  issue: string;
}

/**
 * "Check ingredient compatibility" — reuses Module 48's exact
 * allergen/fragrance-conflict logic (customer's own known_allergens
 * and avoid_fragrance), applied across whichever routine steps
 * already have an identified product (via a linked package once
 * something has actually been sourced and matched — Module 4/17's
 * existing product-matching flow). Steps without an identified
 * product yet are silently skipped rather than guessed at; this
 * reflects real known conflicts, not a prediction about products that
 * haven't been sourced.
 */
export async function getRoutineIngredientCompatibility(
  supabase: SupabaseClient,
  customerId: string,
  routineId: string
): Promise<RoutineCompatibilityIssue[]> {
  const { data: profile } = await supabase
    .from("profiles")
    .select("known_allergens, avoid_fragrance")
    .eq("id", customerId)
    .single<{ known_allergens: string[] | null; avoid_fragrance: boolean }>();

  const { data: requests } = await supabase
    .from("personal_shopping_requests")
    .select("routine_step_name, packages!personal_shopping_request_id(products(name, allergens, is_perfume))")
    .eq("routine_id", routineId)
    .returns<
      { routine_step_name: string | null; packages: { products: { name: string; allergens: string[] | null; is_perfume: boolean } | null }[] }[]
    >();

  const issues: RoutineCompatibilityIssue[] = [];

  for (const r of requests ?? []) {
    for (const pkg of r.packages) {
      const product = pkg.products;
      if (!product) continue;

      const allergenMatches =
        product.allergens && profile?.known_allergens
          ? product.allergens.filter((a) => profile.known_allergens!.some((k) => k.toLowerCase() === a.toLowerCase()))
          : [];

      if (allergenMatches.length > 0) {
        issues.push({
          stepName: r.routine_step_name ?? "Step",
          productName: product.name,
          issue: `Contains ${allergenMatches.join(", ")}, which you've listed as an allergen.`,
        });
      }

      if (product.is_perfume && profile?.avoid_fragrance) {
        issues.push({
          stepName: r.routine_step_name ?? "Step",
          productName: product.name,
          issue: "Contains fragrance, which you previously asked Hanna to avoid.",
        });
      }
    }
  }

  return issues;
}
