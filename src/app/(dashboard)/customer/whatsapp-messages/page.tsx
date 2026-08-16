import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";

export default async function CustomerWhatsAppMessagesPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: messages } = await supabase
    .from("whatsapp_messages")
    .select("*")
    .eq("customer_id", user!.id)
    .order("created_at", { ascending: true });

  return (
    <div>
      <PageHeader
        eyebrow="WhatsApp Concierge"
        title="Your WhatsApp conversation"
        description="Everything you've messaged Hanna on WhatsApp, in sync with your account here."
      />

      {!messages || messages.length === 0 ? (
        <EmptyState title="No messages yet" body="Message Hanna on WhatsApp and it'll show up here too." />
      ) : (
        <div className="space-y-2">
          {messages.map((m) => (
            <div key={m.id} className={`max-w-md rounded-md p-3 text-sm ${m.direction === "OUTBOUND" ? "ml-auto bg-indigo/10 text-ink" : "bg-white/60 text-ink"}`}>
              <p>{m.content || `[${m.message_type}]`}</p>
              <p className="mt-1 text-[11px] text-slate-muted">{new Date(m.created_at).toLocaleString()}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
