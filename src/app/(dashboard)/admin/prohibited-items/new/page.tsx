import { PageHeader } from "@/components/PageHeader";
import { ProhibitedItemForm } from "../ProhibitedItemForm";

export default function NewProhibitedItemPage() {
  return (
    <div>
      <PageHeader
        eyebrow="Admin"
        title="Add a prohibited-item rule"
        description="Flagged automatically during customs declaration generation, and blocks label creation until resolved."
      />
      <ProhibitedItemForm />
    </div>
  );
}
