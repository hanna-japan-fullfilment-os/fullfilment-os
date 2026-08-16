import { PageHeader } from "@/components/PageHeader";
import { LandedCostRuleForm } from "../LandedCostRuleForm";

export default function NewLandedCostRulePage() {
  return (
    <div>
      <PageHeader
        eyebrow="Admin"
        title="New landed-cost rule"
        description="Verify these figures against current official Receita Federal / Remessa Conforme guidance before marking as verified."
      />
      <LandedCostRuleForm />
    </div>
  );
}
