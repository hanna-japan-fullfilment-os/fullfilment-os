export function PageHeader({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string;
  title: string;
  description?: string;
}) {
  return (
    <div className="mb-6 border-b border-sand-border pb-5">
      <span className="text-xs font-medium uppercase tracking-widest text-vermilion">
        {eyebrow}
      </span>
      <h1 className="mt-1 font-[family-name:var(--font-display)] text-2xl font-semibold text-ink">
        {title}
      </h1>
      {description && (
        <p className="mt-1 text-sm text-slate-muted">{description}</p>
      )}
    </div>
  );
}
