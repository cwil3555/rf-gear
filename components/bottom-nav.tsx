"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { APP_TABS } from "@/lib/constants";
import { cn } from "@/lib/utils";

export function BottomNav() {
  const pathname = usePathname();

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-800/70 bg-slate-950/95 backdrop-blur">
      <ul className="mx-auto grid max-w-3xl grid-cols-5">
        {APP_TABS.map((tab) => {
          const active = pathname === tab.href || pathname.startsWith(`${tab.href}/`);

          return (
            <li key={tab.href}>
              <Link
                href={tab.href}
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
