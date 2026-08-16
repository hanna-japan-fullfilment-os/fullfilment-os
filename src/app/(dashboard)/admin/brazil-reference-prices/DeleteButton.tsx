"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { deleteBrazilReferencePrice } from "./actions";

export function DeleteButton({ id }: { id: string }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function handleDelete() {
    if (!confirm("Delete this reference price?")) return;
    startTransition(async () => {
      await deleteBrazilReferencePrice(id);
      router.refresh();
    });
  }

  return (
    <button
      type="button"
      onClick={handleDelete}
      disabled={isPending}
      className="text-xs font-medium text-vermilion hover:underline disabled:opacity-50"
    >
      Delete
    </button>
  );
}
