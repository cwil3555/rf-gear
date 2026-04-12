"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

import { APP_TABS, DEFAULT_TAB_ID, type AppTabId } from "@/lib/constants";
import { cn } from "@/lib/utils";

export function BottomNav() {
  const pathname = usePathname();
  const [activeHashTab, setActiveHashTab] = useState<AppTabId>(DEFAULT_TAB_ID);

  useEffect(() => {
    const syncFromHash = () => {
      const hash = window.location.hash.replace("#", "");
      const match = APP_TABS.find((tab) => tab.id === hash);
      setActiveHashTab(match?.id ?? DEFAULT_TAB_ID);
    };
    syncFromHash();
    window.addEventListener("hashchange", syncFromHash);
    return () => window.removeEventListener("hashchange", syncFromHash);
  }, []);

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-800/70 bg-slate-950/95 backdrop-blur">
      <ul className="mx-auto grid max-w-3xl grid-cols-5">
        {APP_TABS.map((tab) => {
          const active =
            pathname === "/gear"
              ? activeHashTab === tab.id
              : pathname === tab.route || pathname.startsWith(`${tab.route}/`);

          return (
            <li key={tab.id}>
              <Link
                href={`/gear#${tab.id}`}
                scroll={false}
                className={cn(
                  "flex min-h-16 items-center justify-center px-1 py-3 text-center text-xs font-semibold tracking-wide text-slate-400 transition",
                  active ? "text-sky-300" : "hover:text-slate-100",
                )}
              >
                {tab.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
