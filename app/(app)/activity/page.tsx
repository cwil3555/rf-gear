"use client";

import { useEffect, useState } from "react";
import { ActivityFeed } from "@/components/activity-feed";
import { getSupabaseClient } from "@/lib/supabase";
import type { ActivityLogRow, ProfileRow } from "@/types/database";
import { useAuth } from "@/components/auth-provider";

export default function ActivityPage() {
  const { user } = useAuth();
  const [supabase] = useState(() => getSupabaseClient());
  const [members, setMembers] = useState<ProfileRow[]>([]);
  const [activities, setActivities] = useState<ActivityLogRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      if (!user) return;
      const [{ data: membersData, error: membersError }, { data: activityData, error: activityError }] =
        await Promise.all([
          supabase.from("profiles").select("*").order("display_name"),
          supabase.from("activity_log").select("*").order("created_at", { ascending: false }).limit(300),
        ]);
      const firstError = membersError ?? activityError;
      if (firstError) {
        setError(firstError.message);
      } else {
        setMembers(membersData ?? []);
        setActivities(activityData ?? []);
        setError(null);
      }
      setLoading(false);
    }
    void load();
  }, [supabase, user]);

  if (!user) return null;
  if (loading) return <p className="text-sm text-slate-400">Loading activity...</p>;
  if (error) return <p className="text-sm text-red-300">{error}</p>;

  return (
    <main className="flex flex-col gap-4 pb-28 pt-1">
      <section className="panel p-4">
        <h2 className="text-lg font-semibold">Activity Feed</h2>
        <p className="mt-1 text-sm text-slate-400">
          Track every add, edit, delete, and status change across the band.
        </p>
      </section>
      <ActivityFeed activities={activities} members={members} />
    </main>
  );
}
