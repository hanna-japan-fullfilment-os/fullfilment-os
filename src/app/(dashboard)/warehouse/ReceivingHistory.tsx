import { getRecentReceivingEvents } from "./actions";
import { EmptyState } from "@/components/EmptyState";

const ACTION_LABEL: Record<string, string> = {
  REGISTERED: "Registered",
  RECEIVED: "Received",
  UPDATED: "Updated",
  NOTIFIED: "Customer notified",
  NOTIFY_FAILED: "Notification failed",
};

const ACTION_COLOR: Record<string, string> = {
  REGISTERED: "text-indigo",
  RECEIVED: "text-sage",
  UPDATED: "text-slate-muted",
  NOTIFIED: "text-sage",
  NOTIFY_FAILED: "text-vermilion",
};

interface EventRow {
  id: string;
  action: string;
  notes: string | null;
  created_at: string;
  packages: { merchant: string | null; tracking_number: string | null } | null;
  profiles: { full_name: string } | null;
}

export async function ReceivingHistory() {
  const events = (await getRecentReceivingEvents(20)) as unknown as EventRow[];

  if (events.length === 0) {
    return (
      <EmptyState
        title="No receiving activity yet"
        body="Every package registered or received will show up here, with who did it and when."
      />
    );
  }

  return (
    <div className="overflow-hidden rounded-lg border border-sand-border bg-white/60">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-sand-border text-xs uppercase tracking-wide text-slate-muted">
          <tr>
            <th className="px-4 py-3">When</th>
            <th className="px-4 py-3">Action</th>
            <th className="px-4 py-3">Package</th>
            <th className="px-4 py-3">Staff</th>
            <th className="px-4 py-3">Notes</th>
          </tr>
        </thead>
        <tbody>
          {events.map((e) => (
            <tr key={e.id} className="border-b border-sand-border last:border-0">
              <td className="px-4 py-3 whitespace-nowrap text-slate-muted">
                {new Date(e.created_at).toLocaleString()}
              </td>
              <td className={`px-4 py-3 font-medium ${ACTION_COLOR[e.action] ?? "text-ink"}`}>
                {ACTION_LABEL[e.action] ?? e.action}
              </td>
              <td className="px-4 py-3 text-ink">
                {e.packages?.merchant || "—"}
                {e.packages?.tracking_number && (
                  <span className="ml-2 font-[family-name:var(--font-mono)] text-xs text-slate-muted">
                    {e.packages.tracking_number}
                  </span>
                )}
              </td>
              <td className="px-4 py-3 text-slate-muted">{e.profiles?.full_name || "—"}</td>
              <td className="px-4 py-3 text-xs text-slate-muted">{e.notes || "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
