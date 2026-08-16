import { PageHeader } from "@/components/PageHeader";
import { ConciergeChat } from "./ConciergeChat";

export default function ConciergePage() {
  return (
    <div>
      <PageHeader
        eyebrow="Personal Shopping"
        title="AI shopping concierge"
        description="Describe what you're looking for, or send a screenshot — the concierge searches Japanese stores and marketplaces for you."
      />
      <ConciergeChat />
    </div>
  );
}
