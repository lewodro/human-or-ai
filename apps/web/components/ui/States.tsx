export function EmptyState({
  title,
  body,
  action,
}: {
  title: string;
  body: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center rounded-[1.5rem] border border-dashed border-line px-6 py-12 text-center">
      <div className="flex items-end gap-1 opacity-70">
        <span className="h-8 w-8 rounded-full bg-human" />
        <span className="mb-2 h-1 w-1 rounded-full bg-muted" />
        <span className="h-8 w-8 rounded-[10px] bg-ai" />
      </div>
      <h3 className="mt-4 font-display text-lg font-bold">{title}</h3>
      <p className="mt-1 max-w-sm text-xs leading-relaxed text-muted">{body}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorState({
  title = "Couldn't load that.",
  body,
  onRetry,
}: {
  title?: string;
  body?: string;
  onRetry?: () => void;
}) {
  return (
    <div className="rounded-[1.5rem] border border-coral/40 bg-coral/10 px-5 py-6 text-center" role="alert">
      <h3 className="font-display text-lg font-bold">{title}</h3>
      {body && <p className="mt-1 text-xs text-muted">{body}</p>}
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="tap mt-4 rounded-full bg-ink px-4 py-2 text-xs font-semibold text-paper"
        >
          Try again
        </button>
      )}
    </div>
  );
}

export function LoadingRows({ rows = 5 }: { rows?: number }) {
  return (
    <div className="space-y-2 p-4" aria-hidden="true">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="h-9 animate-pulse rounded-lg bg-surface-2" />
      ))}
    </div>
  );
}
