import { useAuth } from "../context/AuthContext";

export default function Header({ onCompose }: { onCompose: () => void }) {
  const { user, logout } = useAuth();

  return (
    <header className="flex items-center justify-between border-b border-ink-700 px-8 py-5">
      <div className="flex items-center gap-3">
        <div className="h-2 w-2 rounded-full bg-signal pulse-dot text-signal" />
        <span className="font-display text-xl text-paper">Dispatch</span>
      </div>

      <div className="flex items-center gap-4">
        <button
          onClick={onCompose}
          className="border border-signal bg-signal/10 px-4 py-2 text-sm font-medium text-signal transition hover:bg-signal hover:text-ink-950"
        >
          + Compose new email
        </button>

        {user && (
          <div className="flex items-center gap-3 border-l border-ink-700 pl-4">
            {user.picture ? (
              <img
                src={user.picture}
                alt=""
                className="h-8 w-8 rounded-full border border-ink-600"
              />
            ) : (
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-ink-700 font-mono text-xs">
                {user.name?.[0] ?? "?"}
              </div>
            )}
            <div className="hidden text-right sm:block">
              <div className="text-sm leading-none text-paper">{user.name}</div>
              <div className="text-xs leading-none text-paper/40">{user.email}</div>
            </div>
            <button
              onClick={logout}
              className="ml-2 font-mono text-xs uppercase tracking-wide text-paper/40 hover:text-signal"
            >
              Logout
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
