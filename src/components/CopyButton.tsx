"use client";

import { useState } from "react";

export function CopyButton({ text, label = "Copy address" }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API unavailable (e.g. insecure context) — fail quietly,
      // the address is still selectable/readable on the page.
    }
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      className="rounded-md bg-indigo px-4 py-2 text-sm font-medium text-paper transition hover:bg-indigo-deep"
    >
      {copied ? "Copied" : label}
    </button>
  );
}
