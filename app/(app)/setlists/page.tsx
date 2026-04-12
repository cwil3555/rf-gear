"use client";

import { useEffect, useState } from "react";
import { SetlistsManager } from "@/components/setlists-manager";
import { getSupabaseClient } from "@/lib/supabase";
import { useAuth } from "@/components/auth-provider";
import type { GigRow, SetlistItemRow, SetlistRow, SongRow } from "@/types/database";

export default function SetlistsPage() {
  const { user } = useAuth();
  const supabase = getSupabaseClient();
  const [gigs, setGigs] = useState<GigRow[]>([]);
  const [songs, setSongs] = useState<SongRow[]>([]);
  const [setlists, setSetlists] = useState<SetlistRow[]>([]);
  const [items, setItems] = useState<SetlistItemRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      if (!user) return;
      const [{ data: gigData, error: gigError }, { data: songData, error: songError }, { data: setlistData, error: setlistError }, { data: itemData, error: itemError }] =
        await Promise.all([
          supabase.from("gigs").select("*").order("date", { ascending: false }),
          supabase.from("songs").select("*").order("title"),
          supabase.from("setlists").select("*").order("created_at", { ascending: false }),
          supabase.from("setlist_items").select("*"),
        ]);
      const firstError = gigError ?? songError ?? setlistError ?? itemError;
      if (firstError) {
        setError(firstError.message);
      } else {
        setGigs(gigData ?? []);
        setSongs(songData ?? []);
        setSetlists(setlistData ?? []);
        setItems(itemData ?? []);
        setError(null);
      }
      setLoading(false);
    }
    void load();
  }, [supabase, user]);

  if (!user) return null;
  if (loading) return <p className="text-sm text-slate-400">Loading setlists...</p>;
  if (error) return <p className="text-sm text-red-300">{error}</p>;

  return (
    <div className="space-y-4 pb-24">
      <h2 className="text-xl font-semibold">Setlists</h2>
      <p className="text-sm text-slate-400">Build and reorder songs for any past or current gig.</p>
      <SetlistsManager
        gigs={gigs}
        songs={songs}
        setlists={setlists}
        setlistItems={items}
        userId={user.id}
      />
    </div>
  );
}
