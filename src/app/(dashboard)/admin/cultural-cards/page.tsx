import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { NewCardForm } from "./NewCardForm";
import { listAllCards } from "@/lib/services/cultural-cards";

export default async function CulturalCardsAdminPage() {
  const supabase = await createClient();
  const cards = await listAllCards(supabase);

  return (
    <div>
      <PageHeader
        eyebrow="Admin"
        title="Cultural explanation cards"
        description="A reusable library — attach any card to any relevant product from the inventory detail page."
      />

      <div className="mb-6">
        <NewCardForm />
      </div>

      {cards.length === 0 ? (
        <EmptyState title="No cards yet" body="Add the first one above." />
      ) : (
        <div className="space-y-2">
          {cards.map((c) => (
            <div key={c.id} className="rounded-md border border-sand-border bg-white/60 p-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-indigo">{c.category.replace(/_/g, " ")}</p>
              <p className="text-sm text-ink">{c.title}</p>
              <p className="text-xs text-slate-muted">{c.explanation_pt}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
