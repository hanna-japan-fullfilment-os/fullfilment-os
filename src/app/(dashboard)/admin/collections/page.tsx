import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { listAllCollections } from "@/lib/services/collections";

export default async function AdminCollectionsPage() {
  const supabase = await createClient();
  const { data: collections } = await listAllCollections(supabase);

  return (
    <div>
      <PageHeader
        eyebrow="Admin"
        title="Collections"
        description="Curated picks, new-release calendar, and limited-edition alerts — all managed as collections."
      />

      <div className="mb-6">
        <Link
          href="/admin/collections/new"
          className="inline-block rounded-md bg-indigo px-4 py-2 text-sm font-medium text-paper transition hover:bg-indigo-deep"
        >
          + New collection
        </Link>
      </div>

      {!collections || collections.length === 0 ? (
        <EmptyState title="No collections yet" body="Create the first one." />
      ) : (
        <div className="overflow-hidden rounded-lg border border-sand-border bg-white/60">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-sand-border text-xs uppercase tracking-wide text-slate-muted">
              <tr>
                <th className="px-4 py-3">Title</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody>
              {collections.map((c) => (
                <tr key={c.id} className="border-b border-sand-border last:border-0">
                  <td className="px-4 py-3 text-ink">
                    <Link href={`/admin/collections/${c.id}`} className="hover:text-indigo hover:underline">
                      {c.title}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-slate-muted">{c.collection_type.replace(/_/g, " ")}</td>
                  <td className="px-4 py-3">
                    <span className={`text-xs font-medium ${c.is_published ? "text-sage" : "text-slate-muted"}`}>
                      {c.is_published ? "Published" : "Draft"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
