import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { CreateKeyForm } from "./CreateKeyForm";
import { RevokeKeyButton } from "./RevokeKeyButton";

interface ApiKeyRow {
  id: string;
  name: string;
  key_prefix: string;
  scopes: string[];
  webhook_url: string | null;
  revoked_at: string | null;
  last_used_at: string | null;
  created_at: string;
}

export default async function ApiKeysPage() {
  const supabase = await createClient();

  const { data: keys } = await supabase
    .from("api_keys")
    .select("id, name, key_prefix, scopes, webhook_url, revoked_at, last_used_at, created_at")
    .order("created_at", { ascending: false })
    .returns<ApiKeyRow[]>();

  return (
    <div>
      <PageHeader
        eyebrow="Admin"
        title="API keys"
        description="For partner and marketplace integrations calling /api/v1/ directly — see API.md for full documentation."
      />

      <div className="mb-8">
        <CreateKeyForm />
      </div>

      {!keys || keys.length === 0 ? (
        <EmptyState title="No API keys yet" body="Create one above to let a partner integrate with your system." />
      ) : (
        <div className="overflow-hidden rounded-lg border border-sand-border bg-white/60">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-sand-border text-xs uppercase tracking-wide text-slate-muted">
              <tr>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Key</th>
                <th className="px-4 py-3">Scopes</th>
                <th className="px-4 py-3">Webhook</th>
                <th className="px-4 py-3">Last used</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {keys.map((k) => (
                <tr key={k.id} className="border-b border-sand-border last:border-0">
                  <td className="px-4 py-3 text-ink">{k.name}</td>
                  <td className="px-4 py-3 font-[family-name:var(--font-mono)] text-xs text-slate-muted">
                    {k.key_prefix}…
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-muted">{k.scopes.join(", ")}</td>
                  <td className="px-4 py-3 text-xs text-slate-muted">
                    {k.webhook_url ? (
                      <span className="text-sage">Configured</span>
                    ) : (
                      <span className="text-slate-muted/60">None</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-muted">
                    {k.last_used_at ? new Date(k.last_used_at).toLocaleDateString() : "Never"}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`text-xs font-medium ${k.revoked_at ? "text-slate-muted" : "text-sage"}`}>
                      {k.revoked_at ? "Revoked" : "Active"}
                    </span>
                  </td>
                  <td className="px-4 py-3">{!k.revoked_at && <RevokeKeyButton keyId={k.id} />}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
