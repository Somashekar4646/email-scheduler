import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { api } from "../api/client";

export default function Login() {
  const [params] = useSearchParams();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (params.get("error") === "oauth_failed") {
      setError("Google sign-in didn't go through. Try again.");
    }
  }, [params]);

  return (
    <div className="grid min-h-screen grid-cols-1 md:grid-cols-[1.2fr_1fr]">
      {/* Left: identity panel */}
      <div className="relative flex flex-col justify-between overflow-hidden border-b border-ink-700 p-10 md:border-b-0 md:border-r">
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              "repeating-linear-gradient(0deg, #E8A63C 0, #E8A63C 1px, transparent 1px, transparent 28px)",
          }}
        />
        <div className="relative">
          <div className="font-mono text-xs uppercase tracking-[0.3em] text-signal">
            manifest / 01
          </div>
          <h1 className="mt-6 font-display text-6xl leading-[1.05] text-paper">
            Dispatch
          </h1>
          <p className="mt-4 max-w-sm text-sm text-paper/60">
            A scheduler for outbound mail that never forgets a send time —
            queued, throttled, and delivered on a clock you set.
          </p>
        </div>

        <div className="relative grid grid-cols-3 gap-6 font-mono text-xs text-paper/50">
          <div>
            <div className="text-signal">01</div>
            <div className="mt-1">Compose &amp; upload leads</div>
          </div>
          <div>
            <div className="text-signal">02</div>
            <div className="mt-1">Queued via BullMQ + Redis</div>
          </div>
          <div>
            <div className="text-signal">03</div>
            <div className="mt-1">Throttled, no cron</div>
          </div>
        </div>
      </div>

      {/* Right: sign-in card */}
      <div className="flex items-center justify-center p-10">
        <div className="w-full max-w-sm">
          <div className="border border-ink-600 bg-ink-900/60 p-8">
            <div className="font-mono text-[11px] uppercase tracking-[0.25em] text-paper/40">
              sign in to continue
            </div>
            <h2 className="mt-2 font-display text-2xl text-paper">
              Access the console
            </h2>

            {error && (
              <div className="mt-4 border border-wire-red/40 bg-wire-red/10 px-3 py-2 text-xs text-wire-red">
                {error}
              </div>
            )}

            <a
              href={api.googleLoginUrl()}
              className="mt-6 flex w-full items-center justify-center gap-3 border border-ink-600 bg-paper px-4 py-3 text-sm font-medium text-ink-950 transition hover:bg-white"
            >
              <GoogleGlyph />
              Continue with Google
            </a>

            <p className="mt-4 text-center text-[11px] text-paper/35">
              Uses your Google account only to identify you — no inbox access
              is requested.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

function GoogleGlyph() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.9c1.7-1.57 2.7-3.88 2.7-6.62Z"
      />
      <path
        fill="#34A853"
        d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.9-2.26c-.8.54-1.84.86-3.06.86-2.35 0-4.34-1.59-5.05-3.72H.98v2.33A9 9 0 0 0 9 18Z"
      />
      <path
        fill="#FBBC05"
        d="M3.95 10.7A5.4 5.4 0 0 1 3.66 9c0-.59.1-1.17.29-1.7V4.97H.98A9 9 0 0 0 0 9c0 1.45.35 2.83.98 4.03l2.97-2.33Z"
      />
      <path
        fill="#EA4335"
        d="M9 3.58c1.32 0 2.51.46 3.44 1.35l2.58-2.58C13.46.89 11.43 0 9 0A9 9 0 0 0 .98 4.97l2.97 2.33C4.66 5.17 6.65 3.58 9 3.58Z"
      />
    </svg>
  );
}
