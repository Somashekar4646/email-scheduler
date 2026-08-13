import { useEffect, useState, useCallback } from "react";
import Header from "../components/Header";
import EmailTable from "../components/EmailTable";
import ComposeModal from "../components/ComposeModal";
import { api } from "../api/client";
import type { EmailRow } from "../types";

type Tab = "scheduled" | "sent";

export default function Dashboard() {
  const [tab, setTab] = useState<Tab>("scheduled");
  const [scheduled, setScheduled] = useState<EmailRow[]>([]);
  const [sent, setSent] = useState<EmailRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [composing, setComposing] = useState(false);

  const load = useCallback(async () => {
    const [s, sn] = await Promise.all([api.scheduled(), api.sent()]);
    setScheduled(s.emails);
    setSent(sn.emails);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
    // Poll so the dashboard reflects worker progress without a manual refresh.
    const id = setInterval(load, 5000);
    return () => clearInterval(id);
  }, [load]);

  return (
    <div className="min-h-screen">
      <Header onCompose={() => setComposing(true)} />

      <main className="mx-auto max-w-5xl px-8 py-10">
        <div className="flex items-center gap-1 border-b border-ink-700">
          <TabButton active={tab === "scheduled"} onClick={() => setTab("scheduled")}>
            Scheduled emails
            <Count value={scheduled.length} />
          </TabButton>
          <TabButton active={tab === "sent"} onClick={() => setTab("sent")}>
            Sent emails
            <Count value={sent.length} />
          </TabButton>
        </div>

        <div className="mt-6">
          {tab === "scheduled" ? (
            <EmailTable rows={scheduled} loading={loading} variant="scheduled" />
          ) : (
            <EmailTable rows={sent} loading={loading} variant="sent" />
          )}
        </div>
      </main>

      {composing && (
        <ComposeModal onClose={() => setComposing(false)} onScheduled={load} />
      )}
    </div>
  );
}

function TabButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={`relative px-4 py-3 font-mono text-xs uppercase tracking-wide transition ${
        active ? "text-signal" : "text-paper/40 hover:text-paper/70"
      }`}
    >
      <span className="flex items-center gap-2">{children}</span>
      {active && <span className="absolute inset-x-0 -bottom-px h-0.5 bg-signal" />}
    </button>
  );
}

function Count({ value }: { value: number }) {
  return (
    <span className="rounded-full border border-current px-1.5 py-0.5 text-[10px] leading-none">
      {value}
    </span>
  );
}
