"use client";

import { useMemo, useState } from "react";
import { formatDistanceToNow } from "date-fns";
import type { ActivityLogRow, ProfileRow } from "@/types/database";
import { MemberBadge } from "./member-badge";

interface ActivityFeedProps {
  activities: ActivityLogRow[];
  members: ProfileRow[];
}

const ENTITY_OPTIONS = [
  { value: "all", label: "All entities" },
  { value: "gear_item", label: "Gear" },
  { value: "song", label: "Songs" },
  { value: "gig", label: "Gigs" },
  { value: "setlist", label: "Setlists" },
  { value: "gig_gear_status", label: "Gig Check" },
];

const ACTION_EMOJI: Record<string, string> = {
  added: "➕",
  updated: "✏️",
  deleted: "🗑️",
  status_change: "✅",
};

function formatAction(activity: ActivityLogRow, actor?: ProfileRow | null) {
  const icon = ACTION_EMOJI[activity.action] ?? "🎵";
  const name = actor?.display_name ?? "Band member";
  const details = activity.details ? ` ${activity.details}` : "";
  return `${icon} ${name} ${activity.action} "${activity.entity_name}".${details}`;
}

export function ActivityFeed({ activities, members }: ActivityFeedProps) {
  const [memberFilter, setMemberFilter] = useState("all");
  const [entityFilter, setEntityFilter] = useState("all");
  const memberMap = useMemo(() => new Map(members.map((member) => [member.id, member])), [members]);

  const filtered = useMemo(() => {
    return activities.filter((activity) => {
      const memberMatch = memberFilter === "all" || activity.user_id === memberFilter;
      const entityMatch = entityFilter === "all" || activity.entity_type === entityFilter;
      return memberMatch && entityMatch;
    });
  }, [activities, memberFilter, entityFilter]);

  return (
    <div className="space-y-4">
      <section className="panel p-4">
        <h3 className="text-base font-semibold">Filters</h3>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <select className="input-field" value={memberFilter} onChange={(event) => setMemberFilter(event.target.value)}>
            <option value="all">All members</option>
            {members.map((member) => (
              <option key={member.id} value={member.id}>
                {member.display_name}
              </option>
            ))}
          </select>
          <select className="input-field" value={entityFilter} onChange={(event) => setEntityFilter(event.target.value)}>
            {ENTITY_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
      </section>

      <section className="space-y-2">
        {filtered.length === 0 ? (
          <div className="panel p-4 text-sm text-slate-400">No activity entries match your filters.</div>
        ) : (
          filtered.map((activity) => {
            const actor = memberMap.get(activity.user_id) ?? null;
            return (
              <article key={activity.id} className="panel p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <MemberBadge profile={actor} fallbackLabel="Band Member" />
                  <time className="text-xs text-slate-400">
                    {formatDistanceToNow(new Date(activity.created_at), { addSuffix: true })}
                  </time>
                </div>
                <p className="mt-3 text-sm text-slate-100">{formatAction(activity, actor)}</p>
                <p className="mt-1 text-xs uppercase tracking-wide text-slate-500">{activity.entity_type}</p>
              </article>
            );
          })
        )}
      </section>
    </div>
  );
}
