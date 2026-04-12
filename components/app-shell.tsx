"use client";

import { useRouter } from "next/navigation";
import { type ReactNode, useEffect } from "react";
import { BottomNav } from "./bottom-nav";
import { Header } from "./header";
import { useAuth } from "./auth-provider";

export function AppShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { user, profile, loading, authError, signOut } = useAuth();

  useEffect(() => {
    if (loading) return;
    if (authError || !user) {
      router.replace("/login");
      return;
    }
    if (!profile) {
      router.replace("/signup");
    }
  }, [authError, loading, profile, router, user]);

  if (loading || !user || !profile) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-slate-400">
        Loading workspace...
      </div>
    );
  }

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-4xl flex-col">
      <Header profile={profile} onSignOut={() => void signOut().then(() => router.push("/login"))} />
      <main className="flex-1 px-4 pb-24 pt-4 md:px-6">{children}</main>
      <BottomNav />
    </div>
  );
}
