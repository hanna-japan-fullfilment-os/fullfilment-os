"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { removeFromWishlist } from "./actions";

export function RemoveButton({ itemId }: { itemId: string }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function handleRemove() {
    startTransition(async () => {
      await removeFromWishlist(itemId);
      router.refresh();
    });
  }

  return (
    <button
      type="button"
      onClick={handleRemove}
      disabled={isPending}
      className="text-xs font-medium text-vermilion hover:underline disabled:opacity-50"
    >
      Remove
    </button>
  );
}
