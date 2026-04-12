import { APP_NAME } from "@/lib/constants";
import type { ProfileRow } from "@/types/database";
import { ColorDot } from "./color-dot";

interface HeaderProps {
  profile: ProfileRow | null;
  onSignOut?: () => void;
}

export function Header({ profile, onSignOut }: HeaderProps) {
  return (
    <header className="sticky top-0 z-20 border-b border-white/10 bg-slate-950/95 backdrop-blur">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
        <div>
          <p className="text-xs uppercase tracking-widest text-slate-400">Band Ops</p>
          <h1 className="text-lg font-semibold text-slate-100">{APP_NAME}</h1>
        </div>
        <div className="flex items-center gap-2 rounded-full border border-white/10 bg-slate-900 px-3 py-1.5">
          <ColorDot color={profile?.color ?? "#64748b"} />
          <span className="text-sm text-slate-200">{profile?.display_name ?? "Unknown Member"}</span>
        </div>
        {onSignOut ? (
          <button type="button" className="btn-secondary ml-2" onClick={onSignOut}>
            Log out
          </button>
        ) : null}
      </div>
    </header>
  );
}
