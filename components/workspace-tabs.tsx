"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "@/components/auth-provider";
import { ActivityFeed } from "@/components/activity-feed";
import { DashboardSummary } from "@/components/dashboard-summary";
import { GearInventory } from "@/components/gear-inventory";
import { LoadoutBoard } from "@/components/loadout-board";
import { RehearsalScheduler } from "@/components/rehearsal-scheduler";
import { SetlistsManager } from "@/components/setlists-manager";
import { SongsManager } from "@/components/songs-manager";
import { APP_TABS, DEFAULT_TAB_ID, type AppTabId } from "@/lib/constants";
import { getSupabaseClient } from "@/lib/supabase";
import type {
  ActivityLogRow,
  CategoryRow,
  GearItemRow,
  GigGearStatusRow,
  GigRow,
  ProfileRow,
  RehearsalRow,
  SetlistItemRow,
  SetlistRow,
  SongRow,
} from "@/types/database";

function getTabFromHash(): AppTabId {
  if (typeof window === "undefined") return DEFAULT_TAB_ID;
  const hash = window.location.hash.replace("#", "");
  const normalizedHash = hash === "loadout" ? "gigcheck" : hash;
  return APP_TABS.some((tab) => tab.id === normalizedHash)
    ? (normalizedHash as AppTabId)
    : DEFAULT_TAB_ID;
}

export function WorkspaceTabs() {
  const { user, loading: authLoading } = useAuth();
  const supabase = useMemo(() => getSupabaseClient(), []);
  const [activeTab, setActiveTab] = useState<AppTabId>(getTabFromHash);
  const [gearMemberFilterId, setGearMemberFilterId] = useState<string>("all");
  const [gigCheckMemberFilterId, setGigCheckMemberFilterId] = useState<string>("all");
  const [members, setMembers] = useState<ProfileRow[]>([]);
  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [gearItems, setGearItems] = useState<GearItemRow[]>([]);
  const [gigs, setGigs] = useState<GigRow[]>([]);
  const [statusRows, setStatusRows] = useState<GigGearStatusRow[]>([]);
  const [songs, setSongs] = useState<SongRow[]>([]);
  const [setlists, setSetlists] = useState<SetlistRow[]>([]);
  const [setlistItems, setSetlistItems] = useState<SetlistItemRow[]>([]);
  const [rehearsals, setRehearsals] = useState<RehearsalRow[]>([]);
  const [activities, setActivities] = useState<ActivityLogRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refreshWorkspaceData = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }

    setLoading(true);
    const [
      { data: memberData, error: memberError },
      { data: categoryData, error: categoryError },
      { data: gearData, error: gearError },
      { data: gigData, error: gigError },
      { data: statusData, error: statusError },
      { data: songData, error: songError },
      { data: setlistData, error: setlistError },
      { data: setlistItemData, error: setlistItemError },
      { data: rehearsalData, error: rehearsalError },
      { data: activityData, error: activityError },
    ] = await Promise.all([
      supabase.from("profiles").select("*").order("display_name"),
      supabase.from("categories").select("*"),
      supabase.from("gear_items").select("*"),
      supabase.from("gigs").select("*").order("date", { ascending: false }),
      supabase.from("gig_gear_status").select("*"),
      supabase.from("songs").select("*").order("title"),
      supabase.from("setlists").select("*").order("created_at", { ascending: false }),
      supabase.from("setlist_items").select("*"),
      supabase.from("rehearsals").select("*").order("date", { ascending: true }),
      supabase.from("activity_log").select("*").order("created_at", { ascending: false }).limit(300),
    ]);

    const firstError =
      memberError ??
      categoryError ??
      gearError ??
      gigError ??
      statusError ??
      songError ??
      setlistError ??
      setlistItemError ??
      rehearsalError ??
      activityError;

    if (firstError) {
      setError(firstError.message);
    } else {
      setMembers(memberData ?? []);
      setCategories(categoryData ?? []);
      setGearItems(gearData ?? []);
      setGigs(gigData ?? []);
      setStatusRows(statusData ?? []);
      setSongs(songData ?? []);
      setSetlists(setlistData ?? []);
      setSetlistItems(setlistItemData ?? []);
      setRehearsals(rehearsalData ?? []);
      setActivities(activityData ?? []);
      setError(null);
    }
    setLoading(false);
  }, [supabase, user]);

  useEffect(() => {
    const syncFromHash = () => setActiveTab(getTabFromHash());
    const syncFromTabEvent = (event: Event) => {
      const tabId = (event as CustomEvent<AppTabId>).detail;
      setActiveTab(tabId);
    };

    syncFromHash();
    window.addEventListener("hashchange", syncFromHash);
    window.addEventListener("workspace-tab-select", syncFromTabEvent as EventListener);
    return () => {
      window.removeEventListener("hashchange", syncFromHash);
      window.removeEventListener("workspace-tab-select", syncFromTabEvent as EventListener);
    };
  }, []);

  useEffect(() => {
    if (authLoading) {
      return;
    }
    if (!user) {
      setLoading(false);
      return;
    }

    void refreshWorkspaceData();
  }, [authLoading, refreshWorkspaceData, user]);

  if (authLoading || loading) return <p className="text-sm text-slate-400">Loading workspace...</p>;
  if (!user) return null;
  if (error) return <p className="text-sm text-red-300">{error}</p>;

  const profile = members.find((member) => member.id === user.id);
  if (!profile) return <p className="text-sm text-slate-400">Complete signup to continue.</p>;

  const activeGig = gigs.find((gig) => gig.is_active) ?? null;

  return (
    <div className="pb-20">
      <section className={activeTab === "gear" ? "block space-y-4" : "hidden"}>
        <DashboardSummary currentProfile={profile} activities={activities} profiles={members} />
        <GearInventory
          categories={categories}
          gearItems={gearItems}
          members={members}
          userId={user.id}
          memberFilterId={gearMemberFilterId}
          onMemberFilterChange={setGearMemberFilterId}
          onWorkspaceRefresh={refreshWorkspaceData}
        />
      </section>

      <section className={activeTab === "gigcheck" ? "block" : "hidden"}>
        <LoadoutBoard
          activeGig={activeGig}
          gigs={gigs}
          gearItems={gearItems}
          statusRows={statusRows}
          members={members}
          user={profile}
          memberFilterId={gigCheckMemberFilterId}
          onMemberFilterChange={setGigCheckMemberFilterId}
          onWorkspaceRefresh={refreshWorkspaceData}
        />
      </section>

      <section className={activeTab === "songs" ? "block space-y-4" : "hidden"}>
        <section className="panel p-4">
          <h2 className="text-lg font-semibold">Songs</h2>
          <p className="mt-1 text-sm text-slate-400">Maintain chord charts, keys, and tempo for your catalog.</p>
        </section>
        <SongsManager songs={songs} userId={user.id} onWorkspaceRefresh={refreshWorkspaceData} />
      </section>

      <section className={activeTab === "setlists" ? "block space-y-4" : "hidden"}>
        <h2 className="text-xl font-semibold">Setlists</h2>
        <p className="text-sm text-slate-400">Build and reorder songs for any past or current gig.</p>
        <SetlistsManager
          gigs={gigs}
          songs={songs}
          setlists={setlists}
          setlistItems={setlistItems}
          userId={user.id}
          onWorkspaceRefresh={refreshWorkspaceData}
        />
      </section>

      <section className={activeTab === "rehearsals" ? "block space-y-4" : "hidden"}>
        <section className="panel p-4">
          <h2 className="text-lg font-semibold">Rehearsals</h2>
          <p className="mt-1 text-sm text-slate-400">Schedule and track band practices.</p>
        </section>
        <RehearsalScheduler
          rehearsals={rehearsals}
          userId={user.id}
          onWorkspaceRefresh={refreshWorkspaceData}
        />
      </section>

      <section className={activeTab === "activity" ? "block space-y-4" : "hidden"}>
        <section className="panel p-4">
          <h2 className="text-lg font-semibold">Activity Feed</h2>
          <p className="mt-1 text-sm text-slate-400">
            Track every add, edit, delete, and status change across the band.
          </p>
        </section>
        <ActivityFeed activities={activities} members={members} />
      </section>
    </div>
  );
}
