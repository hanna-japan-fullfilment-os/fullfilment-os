import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { getSustainabilitySummary } from "@/lib/services/sustainability";

export default async function SustainabilityPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const summary = await getSustainabilitySummary(supabase, user!.id);

  const stats = [
    { label: "Packages consolidated", value: summary.packagesConsolidated.toLocaleString() },
    { label: "Packaging volume removed", value: `${(summary.packagingVolumeRemovedCm3 / 1000).toFixed(1)} L` },
    { label: "Shipping-weight reduction", value: `${(summary.shippingWeightReductionG / 1000).toFixed(2)} kg` },
    { label: "Times packaging was reused", value: summary.materialsReusedCount.toLocaleString() },
    { label: "Eco-friendly packaging selections", value: summary.ecoPackagingSelections.toLocaleString() },
  ];

  return (
    <div>
      <PageHeader
        eyebrow="Sustainability"
        title="Your real impact from consolidating"
        description="Real numbers from your own packages and shipments — consolidating into fewer boxes genuinely reduces packaging and shipping volume, which is also what keeps your shipping costs down."
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {stats.map((s) => (
          <div key={s.label} className="rounded-lg border border-sand-border bg-white/60 p-6">
            <p className="text-xs uppercase tracking-wide text-slate-muted">{s.label}</p>
            <p className="font-[family-name:var(--font-display)] text-2xl font-semibold text-ink">{s.value}</p>
          </div>
        ))}
      </div>

      <p className="mt-6 text-xs text-slate-muted">
        Volume and weight figures are computed from the real dimensions of your consolidated packages and the
        final box used — not estimates. &quot;Shipping-weight reduction&quot; uses the same dimensional-weight
        formula carriers use to calculate cost.
      </p>
    </div>
  );
}
