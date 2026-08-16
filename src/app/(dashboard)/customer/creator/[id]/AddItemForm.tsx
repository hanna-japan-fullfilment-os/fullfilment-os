"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { addItemAction } from "../actions";

export function AddItemForm({ collectionId }: { collectionId: string }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [notes, setNotes] = useState("");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!name.trim()) {
      setError("Item name is required");
      return;
    }
    startTransition(async () => {
      const result = await addItemAction(collectionId, { externalName: name, externalUrl: url || undefined, notes: notes || undefined });
      if (result.error) {
        setError(result.error);
        return;
      }
      setName("");
      setUrl("");
      setNotes("");
      router.refresh();
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-2 rounded-md border border-sand-border bg-paper p-3">
      {error && <p className="text-xs text-vermilion">{error}</p>}
      <div className="grid grid-cols-2 gap-2">
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Item name"
          className="rounded-md border border-sand-border bg-white px-2 py-1.5 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
        />
        <input
          type="text"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="Link (optional)"
          className="rounded-md border border-sand-border bg-white px-2 py-1.5 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
        />
      </div>
      <input
        type="text"
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        placeholder="Why you love it"
        className="w-full rounded-md border border-sand-border bg-white px-2 py-1.5 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
      />
      <button
        type="submit"
        disabled={isPending}
        className="rounded-md bg-indigo px-3 py-1.5 text-xs font-medium text-paper hover:bg-indigo-deep disabled:opacity-50"
      >
        {isPending ? "Adding..." : "Add item"}
      </button>
    </form>
  );
}
