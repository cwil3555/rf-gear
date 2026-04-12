"use client";

import { formatDistanceToNow } from "date-fns";
import { useMemo } from "react";
import { ActivityLogRow, ProfileRow } from "@/types/database";
import { memberById } from "@/lib/utils";
import { MemberBadge } from "./member-badge";

interface DashboardSummaryProps {
  currentProfile: ProfileRow;
  activities: ActivityLogRow[];
  profiles: ProfileRow[];
}

export function DashboardSummary({ currentProfile, activities, profiles }: DashboardSummaryProps) {
  const latest = useMemo(() => activities.slice(0, 8), [activities]);

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-white/10 bg-slate-900/80 p-4 shadow-lg shadow-slate-950/30">
        <h2 className="text-lg font-semibold text-slate-100">Welcome back, {currentProfile.display_name}</h2>
        <p className="mt-2 text-sm text-slate-300">
          Running From Gear keeps your inventory, gig check status, songs, setlists, and activity in sync for the whole
          band.
        </p>
      </section>

      <section className="rounded-2xl border border-white/10 bg-slate-900/80 p-4 shadow-lg shadow-slate-950/30">
        <h3 className="text-base font-semibold text-slate-100">Recent Activity</h3>
        <p className="mt-1 text-sm text-slate-400">Quick summary from the activity log.</p>

        <div className="mt-4 space-y-3">
          {latest.map((item) => {
            const member = memberById(profiles, item.user_id);
            return (
              <article
                key={item.id}
                className="rounded-xl border border-white/10 bg-slate-950/60 p-3 text-sm"
              >
                <div className="flex items-center justify-between gap-2">
                  {member ? (
                    <MemberBadge profile={member} />
                  ) : (
                    <span className="text-xs text-slate-500">Unknown member</span>
                  )}
                  <span className="text-xs text-slate-500">
                    {formatDistanceToNow(new Date(item.created_at), { addSuffix: true })}
                  </span>
                </div>
                <p className="mt-2 text-slate-200">
                  <span className="font-medium capitalize">{item.action.replaceAll("_", " ")}</span>{" "}
                  <span className="text-slate-400">{item.entity_type.replaceAll("_", " ")}</span>{" "}
                  <span className="font-medium text-slate-100">&ldquo;{item.entity_name}&rdquo;</span>
                </p>
                {item.details ? <p className="mt-1 text-xs text-slate-400">{item.details}</p> : null}
              </article>
            );
          })}

          {!latest.length ? (
            <p className="rounded-xl border border-dashed border-white/10 p-4 text-sm text-slate-400">
              No activity yet. Your band actions will appear here.
            </p>
          ) : null}
        </div>
      </section>
    </div>
  );
}
