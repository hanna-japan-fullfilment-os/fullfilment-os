"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { createCollection, updateCollection } from "./actions";
import type { Collection } from "@/lib/services/collections";

export function CollectionForm({ collection }: { collection?: Collection }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const [title, setTitle] = useState(collection?.title ?? "");
  const [slug, setSlug] = useState(collection?.slug ?? "");
  const [description, setDescription] = useState(collection?.description ?? "");
  const [collectionType, setCollectionType] = useState<Collection["collection_type"]>(
    collection?.collection_type ?? "CURATED"
  );
  const [isPublished, setIsPublished] = useState(collection?.is_published ?? false);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!title || !slug) {
      setError("Title and slug are required");
      return;
    }

    startTransition(async () => {
      if (collection) {
        const result = await updateCollection(collection.id, {
          title,
          slug,
          description,
          collectionType,
          isPublished,
        });
        if (result.error) {
          setError(result.error);
          return;
        }
        router.refresh();
      } else {
        const result = await createCollection({ title, slug, description, collectionType, isPublished });
        if (result.error || !result.id) {
          setError(result.error ?? "Failed to create");
          return;
        }
        router.push(`/admin/collections/${result.id}`);
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} className="max-w-xl space-y-4 rounded-lg border border-sand-border bg-white/60 p-6">
      {error && <p className="rounded-md bg-vermilion/10 px-3 py-2 text-sm text-vermilion">{error}</p>}
      <div>
        <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">Title</label>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
        />
      </div>
      <div>
        <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
          Slug <span className="normal-case text-slate-muted/70">(URL-friendly)</span>
        </label>
        <input
          type="text"
          value={slug}
          onChange={(e) => setSlug(e.target.value)}
          placeholder="tokyo-stationery-picks"
          className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm font-[family-name:var(--font-mono)] text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
        />
      </div>
      <div>
        <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">Description</label>
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={2}
          className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
        />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">Type</label>
          <select
            value={collectionType}
            onChange={(e) => setCollectionType(e.target.value as Collection["collection_type"])}
            className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
          >
            <option value="CURATED">Curated</option>
            <option value="TRENDING_MANUAL">Trending (manual)</option>
            <option value="NEW_RELEASE">New release calendar</option>
            <option value="LIMITED_EDITION">Limited edition</option>
          </select>
        </div>
        <label className="mt-6 flex items-center gap-2 text-sm text-ink">
          <input type="checkbox" checked={isPublished} onChange={(e) => setIsPublished(e.target.checked)} className="h-4 w-4 accent-indigo" />
          Published
        </label>
      </div>
      <button
        type="submit"
        disabled={isPending}
        className="rounded-md bg-indigo px-4 py-2 text-sm font-medium text-paper transition hover:bg-indigo-deep disabled:opacity-50"
      >
        {isPending ? "Saving..." : collection ? "Save changes" : "Create collection"}
      </button>
    </form>
  );
}
