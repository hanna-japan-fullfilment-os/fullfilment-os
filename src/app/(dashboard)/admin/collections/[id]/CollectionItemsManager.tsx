"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { addCollectionItem, removeCollectionItem } from "../actions";
import type { CollectionItem } from "@/lib/services/collections";

export function CollectionItemsManager({ collectionId, items }: { collectionId: string; items: CollectionItem[] }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [externalName, setExternalName] = useState("");
  const [externalUrl, setExternalUrl] = useState("");
  const [notes, setNotes] = useState("");
  const [releaseDate, setReleaseDate] = useState("");

  function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!externalName.trim()) {
      setError("Item name is required");
      return;
    }
    startTransition(async () => {
      const result = await addCollectionItem(collectionId, {
        externalName,
        externalUrl: externalUrl || undefined,
        notes: notes || undefined,
        releaseDate: releaseDate || undefined,
      });
      if (result.error) {
        setError(result.error);
        return;
      }
      setExternalName("");
      setExternalUrl("");
      setNotes("");
      setReleaseDate("");
      router.refresh();
    });
  }

  function handleRemove(itemId: string) {
    startTransition(async () => {
      await removeCollectionItem(collectionId, itemId);
      router.refresh();
    });
  }

  return (
    <div className="space-y-4">
      {error && <p className="rounded-md bg-vermilion/10 px-3 py-2 text-sm text-vermilion">{error}</p>}

      <form onSubmit={handleAdd} className="grid grid-cols-2 gap-3 rounded-lg border border-sand-border bg-white/60 p-4">
        <input
          type="text"
          value={externalName}
          onChange={(e) => setExternalName(e.target.value)}
          placeholder="Item name"
          className="rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
        />
        <input
          type="url"
          value={externalUrl}
          onChange={(e) => setExternalUrl(e.target.value)}
          placeholder="Link (optional)"
          className="rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
        />
        <input
          type="text"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Notes (optional)"
          className="rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
        />
        <input
          type="date"
          value={releaseDate}
          onChange={(e) => setReleaseDate(e.target.value)}
          className="rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
        />
        <button
          type="submit"
          disabled={isPending}
          className="col-span-2 rounded-md border border-indigo px-4 py-2 text-sm font-medium text-indigo hover:bg-indigo/5 disabled:opacity-50"
        >
          {isPending ? "Adding..." : "+ Add item"}
        </button>
      </form>

      <div className="space-y-2">
        {items.map((item) => (
          <div key={item.id} className="flex items-center justify-between rounded-md border border-sand-border bg-white/60 p-3">
            <div>
              <p className="text-sm text-ink">{item.external_name}</p>
              {item.release_date && <p className="text-xs text-indigo">Release: {item.release_date}</p>}
            </div>
            <button
              type="button"
              onClick={() => handleRemove(item.id)}
              disabled={isPending}
              className="text-xs font-medium text-vermilion hover:underline disabled:opacity-50"
            >
              Remove
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
