import { PageHeader } from "@/components/PageHeader";
import { ListingCheckForm } from "./ListingCheckForm";

export default function ListingCheckPage() {
  return (
    <div>
      <PageHeader
        eyebrow="Second-hand marketplace assistant"
        title="Check a listing before you buy"
        description="Paste a Mercari, Yahoo Auctions, or Rakuma link — we'll translate it and flag anything to watch out for."
      />
      <ListingCheckForm />
    </div>
  );
}
