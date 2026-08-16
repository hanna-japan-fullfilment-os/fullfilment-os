import { PageHeader } from "@/components/PageHeader";
import { NewClaimForm } from "../NewClaimForm";

export default function NewClaimPage() {
  return (
    <div>
      <PageHeader eyebrow="Support" title="Report a problem" description="Tell us what happened." />
      <NewClaimForm />
    </div>
  );
}
