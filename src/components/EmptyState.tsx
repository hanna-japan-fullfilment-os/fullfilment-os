export function EmptyState({
  title,
  body,
}: {
  title: string;
  body: string;
}) {
  return (
    <div className="flex flex-col items-start gap-2 rounded-lg border border-dashed border-sand-border bg-white/40 p-8">
      <span className="stamp text-xs text-slate-muted">EMPTY</span>
      <h3 className="font-[family-name:var(--font-display)] text-base font-semibold text-ink">
        {title}
      </h3>
      <p className="max-w-md text-sm text-slate-muted">{body}</p>
    </div>
  );
}
