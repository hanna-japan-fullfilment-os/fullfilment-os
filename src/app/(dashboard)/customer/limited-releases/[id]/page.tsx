import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { EnterButton } from "./EnterButton";
import { getMyEntry } from "@/lib/services/limited-releases";
import type { LimitedRelease } from "@/lib/services/limited-releases";

const ENTRY_STATUS_LABEL: Record<string, string> = {
  PENDING_PAYMENT: "Payment in progress",
  ENTERED: "Entered — good luck!",
  WON: "You won! Check your requests for next steps.",
  LOST: "Not selected this time — refunded to your Hanna Wallet.",
  REFUNDED: "Refunded",
};

export default async function LimitedReleaseDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: release } = await supabase.from("limited_releases").select("*").eq("id", id).single<LimitedRelease>();
  if (!release) notFound();

  const myEntry = await getMyEntry(supabase, id, user!.id);

  return (
    <div>
      <PageHeader eyebrow="Limited-Release Command Center" title={release.product_name} description={release.description ?? undefined} />

      <div className="mb-6 grid grid-cols-2 gap-3 rounded-lg border border-sand-border bg-white/60 p-6 text-xs text-slate-muted sm:grid-cols-4">
        <p>Launch: {new Date(release.launch_at).toLocaleString()}</p>
        <p>Entry deadline: {new Date(release.entry_deadline).toLocaleString()}</p>
        <p>Quantity: {release.quantity_available}</p>
        <p>Price: ¥{release.price_jpy.toLocaleString()}</p>
      </div>

      {myEntry ? (
        <p className="rounded-md bg-indigo/5 px-4 py-3 text-sm text-ink">{ENTRY_STATUS_LABEL[myEntry.status]}</p>
      ) : release.status === "ENTRY_OPEN" ? (
        <EnterButton releaseId={release.id} />
      ) : (
        <p className="text-sm text-slate-muted">Entries aren&apos;t open for this release.</p>
      )}
    </div>
  );
}
