import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { NewReleaseForm } from "./NewReleaseForm";
import { ReleaseRow } from "./ReleaseRow";
import { listReleases } from "@/lib/services/limited-releases";

export default async function StaffLimitedReleasesPage() {
  const supabase = await createClient();
  const releases = await listReleases(supabase);

  return (
    <div>
      <PageHeader
        eyebrow="Warehouse"
        title="Limited releases"
        description="Real random selection when oversubscribed, real automatic wallet refund for everyone who doesn't win — verified live."
      />

      <div className="mb-6">
        <NewReleaseForm />
      </div>

      {releases.length === 0 ? (
        <EmptyState title="No releases yet" body="Create one above." />
      ) : (
        <div className="space-y-2">
          {releases.map((r) => (
            <ReleaseRow key={r.id} release={r} />
          ))}
        </div>
      )}
    </div>
  );
}
