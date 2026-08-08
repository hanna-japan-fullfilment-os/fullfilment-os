"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { createApiKey } from "./actions";

const SCOPES = [
  { value: "packages:read", label: "Read packages" },
  { value: "packages:write", label: "Create packages" },
];

export function CreateKeyForm() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [name, setName] = useState("");
  const [scopes, setScopes] = useState<string[]>(["packages:read", "packages:write"]);
  const [webhookUrl, setWebhookUrl] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [newKey, setNewKey] = useState<string | null>(null);
  const [newSecret, setNewSecret] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState(false);
  const [copiedSecret, setCopiedSecret] = useState(false);

  function toggleScope(scope: string) {
    setScopes((prev) => (prev.includes(scope) ? prev.filter((s) => s !== scope) : [...prev, scope]));
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError("Give this key a name (e.g. the partner's company)");
      return;
    }

    startTransition(async () => {
      const result = await createApiKey(name, scopes, webhookUrl || undefined);
      if (result.error) {
        setError(result.error);
        return;
      }
      setNewKey(result.apiKey);
      setNewSecret(result.webhookSecret);
    });
  }

  function copy(text: string, setCopied: (v: boolean) => void) {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  if (newKey) {
    return (
      <div className="max-w-lg rounded-lg border border-vermilion bg-vermilion/5 p-6">
        <p className="mb-3 text-sm font-medium text-vermilion">
          Copy these now — they won&apos;t be shown again.
        </p>

        <p className="mb-1 text-xs font-medium uppercase tracking-wide text-slate-muted">API key</p>
        <div className="flex items-center gap-2 rounded-md border border-sand-border bg-white px-3 py-2">
          <code className="flex-1 overflow-x-auto font-[family-name:var(--font-mono)] text-xs text-ink">
            {newKey}
          </code>
          <button
            type="button"
            onClick={() => copy(newKey, setCopiedKey)}
            className="whitespace-nowrap rounded-md bg-indigo px-3 py-1.5 text-xs font-medium text-paper hover:bg-indigo-deep"
          >
            {copiedKey ? "Copied" : "Copy"}
          </button>
        </div>

        {newSecret && (
          <>
            <p className="mb-1 mt-4 text-xs font-medium uppercase tracking-wide text-slate-muted">
              Webhook signing secret
            </p>
            <div className="flex items-center gap-2 rounded-md border border-sand-border bg-white px-3 py-2">
              <code className="flex-1 overflow-x-auto font-[family-name:var(--font-mono)] text-xs text-ink">
                {newSecret}
              </code>
              <button
                type="button"
                onClick={() => copy(newSecret, setCopiedSecret)}
                className="whitespace-nowrap rounded-md bg-indigo px-3 py-1.5 text-xs font-medium text-paper hover:bg-indigo-deep"
              >
                {copiedSecret ? "Copied" : "Copy"}
              </button>
            </div>
            <p className="mt-1 text-xs text-slate-muted">
              Used to sign the <code className="font-[family-name:var(--font-mono)]">X-Hanna-Signature</code>{" "}
              header on webhook deliveries — give this to the partner so they can verify requests really came
              from you.
            </p>
          </>
        )}

        <button
          type="button"
          onClick={() => {
            setNewKey(null);
            setNewSecret(null);
            setName("");
            setWebhookUrl("");
            router.refresh();
          }}
          className="mt-4 rounded-md border border-sand-border px-4 py-2 text-sm font-medium text-ink hover:border-indigo"
        >
          Done
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="max-w-lg space-y-4 rounded-lg border border-sand-border bg-white/60 p-6">
      {error && <p className="rounded-md bg-vermilion/10 px-3 py-2 text-sm text-vermilion">{error}</p>}

      <div>
        <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">Name</label>
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Acme Marketplace"
          className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
        />
      </div>

      <div>
        <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">Scopes</label>
        <div className="mt-2 space-y-2">
          {SCOPES.map((s) => (
            <label key={s.value} className="flex items-center gap-2 text-sm text-ink">
              <input
                type="checkbox"
                checked={scopes.includes(s.value)}
                onChange={() => toggleScope(s.value)}
                className="h-4 w-4 accent-indigo"
              />
              {s.label}
            </label>
          ))}
        </div>
      </div>

      <div>
        <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
          Webhook URL <span className="normal-case text-slate-muted/70">(optional)</span>
        </label>
        <input
          type="url"
          value={webhookUrl}
          onChange={(e) => setWebhookUrl(e.target.value)}
          placeholder="https://partner.example.com/webhooks/hanna-japan"
          className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
        />
        <p className="mt-1 text-xs text-slate-muted">
          Notified when a shipment containing this partner&apos;s packages gets a tracking number.
        </p>
      </div>

      <button
        type="submit"
        disabled={isPending}
        className="rounded-md bg-indigo px-4 py-2 text-sm font-medium text-paper transition hover:bg-indigo-deep disabled:opacity-50"
      >
        {isPending ? "Creating..." : "Create key"}
      </button>
    </form>
  );
}
