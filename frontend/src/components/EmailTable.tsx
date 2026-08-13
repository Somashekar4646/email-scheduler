import EmptyState from "./EmptyState";
import type { EmailRow } from "../types";

const STATUS_STYLES: Record<string, string> = {
  SCHEDULED: "text-paper/60 border-ink-600",
  PROCESSING: "text-signal border-signal/50",
  RATE_LIMITED: "text-signal border-signal/50",
  SENT: "text-wire-green border-wire-green/50",
  FAILED: "text-wire-red border-wire-red/50",
};

function fmt(dt: string | null) {
  if (!dt) return "—";
  return new Date(dt).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function EmailTable({
  rows,
  loading,
  variant,
}: {
  rows: EmailRow[];
  loading: boolean;
  variant: "scheduled" | "sent";
}) {
  if (loading) {
    return (
      <div className="space-y-2">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="h-12 animate-pulse border border-ink-700 bg-ink-800/60" />
        ))}
      </div>
    );
  }

  if (rows.length === 0) {
    return variant === "scheduled" ? (
      <EmptyState
        title="Nothing queued"
        hint="Compose a new email to schedule your first send."
      />
    ) : (
      <EmptyState
        title="Nothing sent yet"
        hint="Sent and failed emails will show up here once jobs run."
      />
    );
  }

  return (
    <div className="overflow-hidden border border-ink-700">
      <table className="w-full text-left text-sm">
        <thead>
          <tr className="border-b border-ink-700 bg-ink-900/60 font-mono text-[11px] uppercase tracking-wide text-paper/40">
            <th className="px-4 py-3 font-normal">Email</th>
            <th className="px-4 py-3 font-normal">Subject</th>
            <th className="px-4 py-3 font-normal">
              {variant === "scheduled" ? "Scheduled time" : "Sent time"}
            </th>
            <th className="px-4 py-3 font-normal">Status</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id} className="border-b border-ink-800 last:border-0 hover:bg-ink-900/40">
              <td className="px-4 py-3 text-paper/80">{row.recipient}</td>
              <td className="max-w-xs truncate px-4 py-3 text-paper/60">{row.subject}</td>
              <td className="px-4 py-3 font-mono text-xs text-paper/50">
                {fmt(variant === "scheduled" ? row.scheduledFor : row.sentAt)}
              </td>
              <td className="px-4 py-3">
                <span
                  className={`inline-block border px-2 py-0.5 font-mono text-[11px] uppercase tracking-wide ${
                    STATUS_STYLES[row.status] ?? "text-paper/60 border-ink-600"
                  }`}
                >
                  {row.status.toLowerCase().replace("_", " ")}
                </span>
                {row.previewUrl && (
                  <a
                    href={row.previewUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="ml-2 text-[11px] text-signal underline underline-offset-2"
                  >
                    preview
                  </a>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
