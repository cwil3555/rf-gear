"use client";

import { useEffect, useState } from "react";
import { GearInventory } from "@/components/gear-inventory";
import { DashboardSummary } from "@/components/dashboard-summary";
import { getSupabaseClient } from "@/lib/supabase";
import { useAuth } from "@/components/auth-provider";
import type { ActivityLogRow, CategoryRow, GearItemRow, ProfileRow } from "@/types/database";

export default function GearPage() {
  const { user } = useAuth();
  const supabase = getSupabaseClient();
  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [gearItems, setGearItems] = useState<GearItemRow[]>([]);
  const [members, setMembers] = useState<ProfileRow[]>([]);
  const [activities, setActivities] = useState<ActivityLogRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      if (!user) return;
      setLoading(true);
      const [{ data: categoryData, error: categoryError }, { data: gearData, error: gearError }, { data: memberData, error: memberError }, { data: activityData, error: activityError }] =
        await Promise.all([
          supabase.from("categories").select("*").order("sort_order"),
          supabase.from("gear_items").select("*").order("name"),
          supabase.from("profiles").select("*").order("display_name"),
          supabase.from("activity_log").select("*").order("created_at", { ascending: false }).limit(10),
        ]);

      const firstError = categoryError ?? gearError ?? memberError ?? activityError;
      if (firstError) {
        setError(firstError.message);
      } else {
        setCategories(categoryData ?? []);
        setGearItems(gearData ?? []);
        setMembers(memberData ?? []);
        setActivities(activityData ?? []);
        setError(null);
      }
      setLoading(false);
    }

    void load();
  }, [supabase, user]);

  if (!user) return null;
  if (loading) return <p className="text-sm text-slate-400">Loading gear...</p>;
  if (error) return <p className="text-sm text-red-300">{error}</p>;

  const profile = members.find((member) => member.id === user.id);
  if (!profile) return <p className="text-sm text-slate-400">Complete signup to continue.</p>;

  return (
    <div className="space-y-4 pb-20">
      <DashboardSummary currentProfile={profile} activities={activities} profiles={members} />
      <GearInventory categories={categories} gearItems={gearItems} members={members} userId={user.id} />
    </div>
  );
}
