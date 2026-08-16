import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";

export default async function WhatsAppMessagesPage() {
  const supabase = await createClient();
  const { data: messages } = await supabase
    .from("whatsapp_messages")
    .select("*, profiles(full_name)")
    .order("created_at", { ascending: false })
    .limit(100);

  return (
    <div>
      <PageHeader
        eyebrow="Warehouse"
        title="WhatsApp conversations"
        description="Synchronized with the main platform — every message here also appears in the customer's own account."
      />

      {!messages || messages.length === 0 ? (
        <EmptyState title="No messages yet" body="Inbound WhatsApp messages will appear here." />
      ) : (
        <div className="space-y-2">
          {messages.map((m) => (
            <div
              key={m.id}
              className={`rounded-md border p-3 ${
                m.needs_human_review ? "border-vermilion/30 bg-vermilion/5" : m.direction === "INBOUND" ? "border-sand-border bg-white/60" : "border-indigo/20 bg-indigo/5"
              }`}
            >
              <div className="flex items-center justify-between text-xs text-slate-muted">
                <span>
                  {m.direction === "INBOUND" ? "←" : "→"} {(m.profiles as unknown as { full_name: string } | null)?.full_name || m.phone_number}
                  {m.needs_human_review && <span className="ml-2 font-semibold text-vermilion">Needs review</span>}
                </span>
                <span>{new Date(m.created_at).toLocaleString()}</span>
              </div>
              <p className="mt-1 text-sm text-ink">{m.content || `[${m.message_type}]`}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
