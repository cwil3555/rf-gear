"use client";

import { useEffect, useMemo, useState } from "react";
import { LoadoutBoard } from "@/components/loadout-board";
import { getSupabaseClient } from "@/lib/supabase";
import { useAuth } from "@/components/auth-provider";
import type { GearItemRow, GigGearStatusRow, GigRow, ProfileRow } from "@/types/database";

export default function LoadoutPage() {
  const { user } = useAuth();
  const supabase = useMemo(() => getSupabaseClient(), []);
  const [profile, setProfile] = useState<ProfileRow | null>(null);
  const [gigs, setGigs] = useState<GigRow[]>([]);
  const [gearItems, setGearItems] = useState<GearItemRow[]>([]);
  const [statusRows, setStatusRows] = useState<GigGearStatusRow[]>([]);
  const [members, setMembers] = useState<ProfileRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      if (!user) return;
      setLoading(true);
      const [{ data: profileData, error: profileError }, { data: gigsData, error: gigsError }, { data: gearData, error: gearError }, { data: statusData, error: statusError }, { data: membersData, error: membersError }] =
        await Promise.all([
          supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
          supabase.from("gigs").select("*").order("date", { ascending: false }),
          supabase.from("gear_items").select("*").order("name"),
          supabase.from("gig_gear_status").select("*"),
          supabase.from("profiles").select("*").order("display_name"),
        ]);

      const firstError = profileError ?? gigsError ?? gearError ?? statusError ?? membersError;
      if (firstError) {
        setError(firstError.message);
      } else {
        setProfile(profileData ?? null);
        setGigs(gigsData ?? []);
        setGearItems(gearData ?? []);
        setStatusRows(statusData ?? []);
        setMembers(membersData ?? []);
        setError(null);
      }
      setLoading(false);
    }

    void load();
  }, [supabase, user]);

  if (!user) return null;
  if (loading) return <p className="text-sm text-slate-400">Loading loadout...</p>;
  if (error) return <p className="text-sm text-red-300">{error}</p>;
  if (!profile) return <p className="text-sm text-slate-400">Complete signup to continue.</p>;

  const activeGig = gigs.find((gig) => gig.is_active) ?? null;

  return (
    <LoadoutBoard
      activeGig={activeGig}
      gigs={gigs}
      gearItems={gearItems}
      statusRows={statusRows}
      members={members}
      user={profile}
    />
  );
}
