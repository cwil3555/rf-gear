"use client";

import { useEffect, useMemo, useState } from "react";
import { SongsManager } from "@/components/songs-manager";
import { getSupabaseClient } from "@/lib/supabase";
import { useAuth } from "@/components/auth-provider";
import type { SongRow } from "@/types/database";

export default function SongsPage() {
  const { user } = useAuth();
  const supabase = useMemo(() => getSupabaseClient(), []);
  const [songs, setSongs] = useState<SongRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      if (!user) return;
      const { data, error: queryError } = await supabase
        .from("songs")
        .select("*")
        .order("created_at", { ascending: false });
      if (queryError) {
        setError(queryError.message);
      } else {
        setSongs(data ?? []);
        setError(null);
      }
      setLoading(false);
    }
    void load();
  }, [supabase, user]);

  if (!user) return null;
  if (loading) return <p className="text-sm text-slate-400">Loading songs...</p>;
  if (error) return <p className="text-sm text-red-300">{error}</p>;

  return (
    <div className="space-y-4 pb-20">
      <section className="panel p-4">
        <h2 className="text-lg font-semibold">Songs</h2>
        <p className="mt-1 text-sm text-slate-400">Maintain chord charts, keys, and tempo for your catalog.</p>
      </section>
      <SongsManager songs={songs} userId={user.id} />
    </div>
  );
}
