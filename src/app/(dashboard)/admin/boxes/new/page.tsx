import { PageHeader } from "@/components/PageHeader";
import { BoxForm } from "../BoxForm";

export default function NewBoxPage() {
  return (
    <div>
      <PageHeader
        eyebrow="Admin"
        title="Add a box size"
        description="New box sizes become available to the packing algorithm once saved."
      />
      <BoxForm />
    </div>
  );
}
