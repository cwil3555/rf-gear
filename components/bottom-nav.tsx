"use client";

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
      const normalizedHash = hash === "loadout" ? "gigcheck" : hash;
      const match = APP_TABS.find((tab) => tab.id === normalizedHash);
      setActiveHashTab(match?.id ?? DEFAULT_TAB_ID);
    };
    syncFromHash();
    window.addEventListener("hashchange", syncFromHash);
    return () => window.removeEventListener("hashchange", syncFromHash);
  }, []);

  const handleTabClick = (tabId: AppTabId) => {
    if (pathname !== "/gear") {
      window.location.replace(`/gear#${tabId}`);
      return;
    }

    setActiveHashTab(tabId);
    window.history.replaceState(
      window.history.state,
      "",
      `${window.location.pathname}#${tabId}`,
    );
    window.dispatchEvent(
      new CustomEvent<AppTabId>("workspace-tab-select", {
        detail: tabId,
      }),
    );
  };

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
              <button
                type="button"
                onClick={() => handleTabClick(tab.id)}
                className={cn(
                  "flex min-h-16 w-full items-center justify-center px-1 py-3 text-center text-xs font-semibold tracking-wide text-slate-400 transition",
                  active ? "text-sky-300" : "hover:text-slate-100",
                )}
              >
                {tab.label}
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
