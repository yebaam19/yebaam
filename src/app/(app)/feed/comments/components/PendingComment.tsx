export function PendingComment({ text }: { text?: string | null }) {
  if (!text) return null;
  return (
    <div role="status" className="mt-2 rounded-lg bg-neutral-100 p-3 text-sm break-words dark:bg-neutral-800">
      <p className="whitespace-pre-wrap">{text}</p>
      <span className="text-xs text-neutral-500">Enviando…</span>
    </div>
  );
}
