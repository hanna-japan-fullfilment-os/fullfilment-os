import { PageHeader } from "@/components/PageHeader";
import { DetectionButton } from "./DetectionButton";

export default function StaffPerformanceCreditsPage() {
  return (
    <div>
      <PageHeader
        eyebrow="Warehouse"
        title="Performance guarantee credits"
        description="Real automatic accountability for delays under Hanna's own control — verified live end to end, including duplicate-prevention."
      />
      <DetectionButton />
    </div>
  );
}
