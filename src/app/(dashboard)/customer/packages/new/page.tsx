import Link from "next/link";
import { PageHeader } from "@/components/PageHeader";
import { addTrackingNumber } from "../../packages-actions";

export default async function NewPackagePage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const params = await searchParams;

  return (
    <div>
      <PageHeader
        eyebrow="Packages"
        title="Add tracking number"
        description="Let us know a package is on its way so we can watch for it."
      />

      <form action={addTrackingNumber} className="max-w-md space-y-4 rounded-lg border border-sand-border bg-white/60 p-6">
        {params.error && (
          <p className="rounded-md bg-vermilion/10 px-3 py-2 text-sm text-vermilion">{params.error}</p>
        )}

        <div>
          <label htmlFor="merchant" className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
            Store / merchant
          </label>
          <input
            id="merchant"
            name="merchant"
            type="text"
            required
            className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
            placeholder="Mercari, Amazon Japan, Shiseido..."
          />
        </div>

        <div>
          <label htmlFor="tracking_number" className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
            Tracking number
          </label>
          <input
            id="tracking_number"
            name="tracking_number"
            type="text"
            required
            className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo font-[family-name:var(--font-mono)]"
            placeholder="1234-5678-9012"
          />
        </div>

        <div>
          <label htmlFor="description" className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
            What is it? <span className="normal-case text-slate-muted/70">(optional)</span>
          </label>
          <input
            id="description"
            name="description"
            type="text"
            className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
            placeholder="Pokémon figure, face cream..."
          />
        </div>

        <div>
          <label htmlFor="expected_arrival_date" className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
            Expected arrival <span className="normal-case text-slate-muted/70">(optional)</span>
          </label>
          <input
            id="expected_arrival_date"
            name="expected_arrival_date"
            type="date"
            className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
          />
        </div>

        <div className="flex items-center gap-3 pt-2">
          <button
            type="submit"
            className="rounded-md bg-indigo px-4 py-2 text-sm font-medium text-paper transition hover:bg-indigo-deep"
          >
            Save
          </button>
          <Link href="/customer/packages" className="text-sm text-slate-muted hover:text-ink">
            Cancel
          </Link>
        </div>
      </form>
    </div>
  );
}
