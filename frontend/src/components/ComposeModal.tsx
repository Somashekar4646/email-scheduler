import { FormEvent, useRef, useState } from "react";
import { api } from "../api/client";
import { useAuth } from "../context/AuthContext";

export default function ComposeModal({
  onClose,
  onScheduled,
}: {
  onClose: () => void;
  onScheduled: () => void;
}) {
  const { user } = useAuth();
  const fileInput = useRef<HTMLInputElement>(null);

  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [leads, setLeads] = useState<string[]>([]);
  const [fileName, setFileName] = useState<string | null>(null);
  const [startTime, setStartTime] = useState(() => {
    const d = new Date(Date.now() + 5 * 60 * 1000); // default: 5 min from now
    d.setSeconds(0, 0);
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 16);
  });
  const [delaySeconds, setDelaySeconds] = useState(2);
  const [hourlyLimit, setHourlyLimit] = useState(200);

  const [parsing, setParsing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFile(file: File) {
    setParsing(true);
    setError(null);
    try {
      const { emails } = await api.parseLeads(file);
      setLeads(emails);
      setFileName(file.name);
    } catch {
      setError("Couldn't parse that file. Use a CSV or plain-text list of emails.");
    } finally {
      setParsing(false);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (leads.length === 0) {
      setError("Upload a lead list with at least one valid email address.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await api.schedule({
        subject,
        body,
        senderEmail: user?.email ?? "sender@example.com",
        startTime: new Date(startTime).toISOString(),
        delayMs: delaySeconds * 1000,
        hourlyLimit,
        recipients: leads,
      });
      onScheduled();
      onClose();
    } catch (err: any) {
      setError(err.message ?? "Failed to schedule emails");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink-950/80 p-4">
      <form
        onSubmit={handleSubmit}
        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto border border-ink-600 bg-ink-900 p-8"
      >
        <div className="flex items-start justify-between">
          <div>
            <div className="font-mono text-[11px] uppercase tracking-[0.25em] text-signal">
              manifest / new
            </div>
            <h2 className="mt-1 font-display text-2xl text-paper">Compose new email</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="font-mono text-xs text-paper/40 hover:text-signal"
          >
            close ✕
          </button>
        </div>

        <div className="mt-6 space-y-5">
          <Field label="Subject">
            <input
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="input"
              placeholder="Your Q3 update from ReachInbox"
            />
          </Field>

          <Field label="Body">
            <textarea
              required
              value={body}
              onChange={(e) => setBody(e.target.value)}
              rows={5}
              className="input resize-none"
              placeholder="HTML or plain text — sent as-is via SMTP."
            />
          </Field>

          <Field label="Lead list (CSV or .txt)">
            <div
              onClick={() => fileInput.current?.click()}
              className="cursor-pointer border border-dashed border-ink-600 px-4 py-6 text-center hover:border-signal/60"
            >
              <input
                ref={fileInput}
                type="file"
                accept=".csv,.txt"
                className="hidden"
                onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
              />
              {parsing ? (
                <span className="text-sm text-paper/40">Parsing…</span>
              ) : fileName ? (
                <span className="font-mono text-sm text-signal">
                  {fileName} — {leads.length} address{leads.length === 1 ? "" : "es"} detected
                </span>
              ) : (
                <span className="text-sm text-paper/40">
                  Click to upload a CSV or text file of email leads
                </span>
              )}
            </div>
          </Field>

          <div className="grid grid-cols-3 gap-4">
            <Field label="Start time">
              <input
                required
                type="datetime-local"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="input"
              />
            </Field>
            <Field label="Delay between emails (s)">
              <input
                required
                type="number"
                min={0}
                value={delaySeconds}
                onChange={(e) => setDelaySeconds(Number(e.target.value))}
                className="input"
              />
            </Field>
            <Field label="Hourly limit">
              <input
                required
                type="number"
                min={1}
                value={hourlyLimit}
                onChange={(e) => setHourlyLimit(Number(e.target.value))}
                className="input"
              />
            </Field>
          </div>
        </div>

        {error && (
          <div className="mt-5 border border-wire-red/40 bg-wire-red/10 px-3 py-2 text-xs text-wire-red">
            {error}
          </div>
        )}

        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="border border-ink-600 px-4 py-2 text-sm text-paper/60 hover:text-paper"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="border border-signal bg-signal px-5 py-2 text-sm font-medium text-ink-950 transition hover:bg-signal-dim disabled:opacity-50"
          >
            {submitting ? "Scheduling…" : "Schedule"}
          </button>
        </div>
      </form>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block font-mono text-[11px] uppercase tracking-wide text-paper/40">
        {label}
      </span>
      {children}
    </label>
  );
}
