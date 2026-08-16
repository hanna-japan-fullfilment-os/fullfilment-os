import { PageHeader } from "@/components/PageHeader";
import { CostCalculatorForm } from "./CostCalculatorForm";

export default function CostCalculatorPage() {
  return (
    <div>
      <PageHeader
        eyebrow="Personal Shopping"
        title="Cost calculator"
        description="See an estimated complete cost — product, shipping, fees, and Brazilian import tax — before you buy anything."
      />
      <CostCalculatorForm />
    </div>
  );
}
