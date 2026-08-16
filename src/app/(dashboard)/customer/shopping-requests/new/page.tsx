import { PageHeader } from "@/components/PageHeader";
import { NewRequestForm } from "../NewRequestForm";

export default function NewShoppingRequestPage() {
  return (
    <div>
      <PageHeader
        eyebrow="Personal Shopping"
        title="Request an item"
        description="Send us a link, a description, or both — we'll price it out and you approve before we buy anything."
      />
      <NewRequestForm />
    </div>
  );
}
