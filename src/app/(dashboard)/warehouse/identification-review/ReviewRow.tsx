"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { markReviewedAction } from "./actions";

export function ReviewRow({ id }: { id: string }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [notes, setNotes] = useState("");

  function handleMarkReviewed() {
    startTransition(async () => {
      await markReviewedAction(id, notes);
      router.refresh();
    });
  }

  return (
    <div className="mt-2 flex gap-2">
      <input
        type="text"
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        placeholder="What did you confirm?"
        className="flex-1 rounded-md border border-sand-border bg-white px-3 py-1.5 text-xs text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
      />
      <button
        type="button"
        onClick={handleMarkReviewed}
        disabled={isPending}
        className="rounded-md bg-indigo px-3 py-1.5 text-xs font-medium text-paper hover:bg-indigo-deep disabled:opacity-50"
      >
        Mark reviewed
      </button>
    </div>
  );
}
