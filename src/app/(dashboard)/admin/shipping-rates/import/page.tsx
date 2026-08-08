import { PageHeader } from "@/components/PageHeader";
import { BulkImportForm } from "./BulkImportForm";

export default function BulkImportRatesPage() {
  return (
    <div>
      <PageHeader
        eyebrow="Admin"
        title="Bulk import rates"
        description="Paste a carrier's published rate sheet to replace all of its tiers at once, instead of editing row by row."
      />
      <BulkImportForm />
    </div>
  );
}
