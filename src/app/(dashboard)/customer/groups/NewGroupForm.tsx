"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createGroupAction } from "./actions";
import type { CostAllocationMethod } from "./actions";

export function NewGroupForm() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [name, setName] = useState("");
  const [method, setMethod] = useState<CostAllocationMethod>("EQUAL_SHARE");
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!name.trim()) {
      setError("Give your group a name");
      return;
    }
    startTransition(async () => {
      const result = await createGroupAction(name, method);
      if (result.error || !result.id) {
        setError(result.error ?? "Failed to create group");
        return;
      }
      router.push(`/customer/groups/${result.id}`);
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3 rounded-lg border border-sand-border bg-white/60 p-6">
      {error && <p className="rounded-md bg-vermilion/10 px-3 py-2 text-sm text-vermilion">{error}</p>}
      <div className="grid grid-cols-2 gap-3">
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Group name (e.g. Anime figure group buy)"
          className="rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
        />
        <select
          value={method}
          onChange={(e) => setMethod(e.target.value as CostAllocationMethod)}
          className="rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
        >
          <option value="EQUAL_SHARE">Equal share</option>
          <option value="ACTUAL_WEIGHT">By actual weight</option>
          <option value="VOLUMETRIC">By volumetric contribution</option>
          <option value="PRODUCT_VALUE">By product value</option>
          <option value="CUSTOM">Custom agreement</option>
        </select>
      </div>
      <button
        type="submit"
        disabled={isPending}
        className="rounded-md bg-indigo px-4 py-2 text-sm font-medium text-paper hover:bg-indigo-deep disabled:opacity-50"
      >
        {isPending ? "Creating..." : "Create group"}
      </button>
    </form>
  );
}
