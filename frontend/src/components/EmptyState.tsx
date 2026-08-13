export default function EmptyState({
  title,
  hint,
}: {
  title: string;
  hint: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center border border-dashed border-ink-600 py-20 text-center">
      <div className="font-mono text-xs uppercase tracking-[0.25em] text-signal">
        empty
      </div>
      <div className="mt-2 font-display text-lg text-paper">{title}</div>
      <div className="mt-1 max-w-xs text-sm text-paper/40">{hint}</div>
    </div>
  );
}
