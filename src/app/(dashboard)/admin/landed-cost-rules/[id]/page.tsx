import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { LandedCostRuleForm } from "../LandedCostRuleForm";
import type { LandedCostRule } from "@/lib/services/landed-cost-rules";

export default async function EditLandedCostRulePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: rule } = await supabase
    .from("landed_cost_rules")
    .select("*")
    .eq("id", id)
    .single<LandedCostRule>();

  if (!rule) {
    notFound();
  }

  return (
    <div>
      <PageHeader eyebrow="Admin" title={`Rule ${rule.rule_version}`} description="Edit this landed-cost rule." />
      <LandedCostRuleForm rule={rule} />
    </div>
  );
}
