import { PageHeader } from "@/components/PageHeader";
import { ReceivingWizard } from "./ReceivingWizard";
import { ReceivingHistory } from "./ReceivingHistory";

export default function WarehouseReceivingPage() {
  return (
    <div>
      <PageHeader
        eyebrow="Warehouse"
        title="Receiving"
        description="Register packages as they physically arrive."
      />

      <ReceivingWizard />

      <div className="mt-10">
        <h2 className="mb-3 font-[family-name:var(--font-display)] text-sm font-semibold text-ink">
          Recent activity
        </h2>
        <ReceivingHistory />
      </div>
    </div>
  );
}
