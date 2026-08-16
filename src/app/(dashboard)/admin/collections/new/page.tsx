import { PageHeader } from "@/components/PageHeader";
import { CollectionForm } from "../CollectionForm";

export default function NewCollectionPage() {
  return (
    <div>
      <PageHeader eyebrow="Admin" title="New collection" description="Create the collection, then add items." />
      <CollectionForm />
    </div>
  );
}
