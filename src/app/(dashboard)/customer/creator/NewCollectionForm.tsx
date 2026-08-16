"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createCreatorCollectionAction } from "./actions";

function slugify(title: string): string {
  return title.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

export function NewCollectionForm() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [isPublished, setIsPublished] = useState(true);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!title.trim()) {
      setError("Give your collection a title");
      return;
    }
    startTransition(async () => {
      const result = await createCreatorCollectionAction({ title, slug: slugify(title), description: description || undefined, isPublished });
      if (result.error || !result.id) {
        setError(result.error ?? "Failed to create collection");
        return;
      }
      router.push(`/customer/creator/${result.id}`);
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-2 rounded-lg border border-sand-border bg-white/60 p-4">
      {error && <p className="text-xs text-vermilion">{error}</p>}
      <input
        type="text"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder='e.g. "My favorite Japanese sunscreens"'
        className="w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
      />
      <textarea
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        placeholder="Short description"
        rows={2}
        className="w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
      />
      <label className="flex items-center gap-2 text-sm text-ink">
        <input type="checkbox" checked={isPublished} onChange={(e) => setIsPublished(e.target.checked)} className="h-4 w-4 accent-indigo" />
        Publish publicly
      </label>
      <button
        type="submit"
        disabled={isPending}
        className="rounded-md bg-indigo px-4 py-2 text-sm font-medium text-paper hover:bg-indigo-deep disabled:opacity-50"
      >
        {isPending ? "Creating..." : "Create collection"}
      </button>
    </form>
  );
}
