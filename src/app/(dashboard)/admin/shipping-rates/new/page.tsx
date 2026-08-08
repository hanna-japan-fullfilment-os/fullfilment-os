import { PageHeader } from "@/components/PageHeader";
import { RateForm } from "../RateForm";

export default function NewRatePage() {
  return (
    <div>
      <PageHeader eyebrow="Admin" title="Add a rate tier" description="One weight band for one carrier and destination." />
      <RateForm />
    </div>
  );
}
