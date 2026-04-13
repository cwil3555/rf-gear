"use client";

import { useAuth } from "./auth-provider";
import { AuthForm } from "./auth-form";
import { WorkspaceTabs } from "./workspace-tabs";
import { BottomNav } from "./bottom-nav";

export function AppShell() {
  const { authState, profile, signOut } = useAuth();

  if (authState === "loading") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950">
        <p className="text-slate-400">Loading...</p>
      </div>
    );
  }

  if (authState === "unauthenticated") {
    return <AuthForm />;
  }

  return (
    <div className="min-h-screen bg-slate-950">
      <header className="border-b border-white/10 px-4 py-3 flex items-center justify-between">
        <div>
          <p className="text-xs text-slate-500 uppercase tracking-wider">Band Ops</p>
          <h1 className="text-xl font-bold text-white">Running From Gear</h1>
        </div>
        {profile && (
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-2 bg-slate-800 px-3 py-1.5 rounded-full">
              <span className="w-3 h-3 rounded-full" style={{ backgroundColor: profile.color }} />
              <span className="text-white text-sm">{profile.display_name}</span>
            </span>
            <button onClick={() => void signOut()} className="btn-secondary text-sm">Log out</button>
          </div>
        )}
      </header>
      <div className="px-4 pb-24 pt-4 md:px-6">
        <WorkspaceTabs />
      </div>
      <BottomNav />
    </div>
  );
}
