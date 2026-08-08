import { PageHeader } from "@/components/PageHeader";
import { ThresholdForm } from "../ThresholdForm";

export default function NewThresholdPage() {
  return (
    <div>
      <PageHeader
        eyebrow="Admin"
        title="Add a customs threshold"
        description="The declared-value cutoff above which CN23 is required instead of CN22, for one destination."
      />
      <ThresholdForm />
    </div>
  );
}
