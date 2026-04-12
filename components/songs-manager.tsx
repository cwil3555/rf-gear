"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { marked } from "marked";
import { createActivity } from "@/lib/activity";
import { getSupabaseClient } from "@/lib/supabase";
import type { SongRow } from "@/types/database";

interface SongsManagerProps {
  songs: SongRow[];
  userId: string;
  onWorkspaceRefresh?: () => Promise<void> | void;
}

interface SongDraft {
  title: string;
  key: string;
  tempo: string;
  chord_chart: string;
  notes: string;
}

const emptyDraft: SongDraft = {
  title: "",
  key: "",
  tempo: "",
  chord_chart: "",
  notes: "",
};

function toDraft(song?: SongRow): SongDraft {
  if (!song) return emptyDraft;
  return {
    title: song.title,
    key: song.key ?? "",
    tempo: song.tempo ? String(song.tempo) : "",
    chord_chart: song.chord_chart,
    notes: song.notes ?? "",
  };
}

export function SongsManager({ songs, userId, onWorkspaceRefresh }: SongsManagerProps) {
  const supabase = getSupabaseClient();
  const [localSongs, setLocalSongs] = useState(songs);
  const [selectedSongId, setSelectedSongId] = useState<number | null>(songs[0]?.id ?? null);
  const [draft, setDraft] = useState<SongDraft>(toDraft(songs[0]));
  const [isCreating, setIsCreating] = useState(songs.length === 0);
  const [error, setError] = useState<string | null>(null);

  const selectedSong = useMemo(
    () => localSongs.find((song) => song.id === selectedSongId) ?? null,
    [localSongs, selectedSongId],
  );

  useEffect(() => {
    setLocalSongs(songs);
    if (songs.length === 0) {
      setSelectedSongId(null);
      setDraft(emptyDraft);
      setIsCreating(true);
      return;
    }
    const fallback = songs[0];
    setSelectedSongId((prev) => {
      if (prev && songs.some((song) => song.id === prev)) {
        return prev;
      }
      return fallback.id;
    });
    setDraft((prev) => (prev.title ? prev : toDraft(fallback)));
  }, [songs]);

  async function saveSong(event: FormEvent) {
    event.preventDefault();
    if (!draft.title.trim()) return;
    setError(null);

    const payload = {
      title: draft.title.trim(),
      key: draft.key.trim() || null,
      tempo: draft.tempo.trim() ? Number(draft.tempo) : null,
      chord_chart: draft.chord_chart.trim(),
      notes: draft.notes.trim() || null,
    };

    if (isCreating || !selectedSong) {
      const { data, error: insertError } = await supabase
        .from("songs")
        .insert(payload)
        .select("*")
        .single();
      if (insertError) {
        setError(insertError.message);
        return;
      }
      setLocalSongs((prev) => [...prev, data]);
      setSelectedSongId(data.id);
      setDraft(toDraft(data));
      setIsCreating(false);
      await createActivity({
        userId,
        action: "added",
        entityType: "song",
        entityName: data.title,
        details: "Created song",
      });
      await onWorkspaceRefresh?.();
      return;
    }

    const { data, error: updateError } = await supabase
      .from("songs")
      .update(payload)
      .eq("id", selectedSong.id)
      .select("*")
      .single();
    if (updateError) {
      setError(updateError.message);
      return;
    }
    setLocalSongs((prev) => prev.map((song) => (song.id === data.id ? data : song)));
    setDraft(toDraft(data));
    await createActivity({
      userId,
      action: "updated",
      entityType: "song",
      entityName: data.title,
      details: "Updated chord chart or metadata",
    });
    await onWorkspaceRefresh?.();
  }

  async function deleteSong(songId: number) {
    const song = localSongs.find((entry) => entry.id === songId);
    if (!song) return;
    setError(null);
    const { error: deleteError } = await supabase.from("songs").delete().eq("id", songId);
    if (deleteError) {
      setError(deleteError.message);
      return;
    }
    const nextSongs = localSongs.filter((entry) => entry.id !== songId);
    setLocalSongs(nextSongs);
    const nextSong = nextSongs[0] ?? null;
    setSelectedSongId(nextSong?.id ?? null);
    setDraft(toDraft(nextSong ?? undefined));
    setIsCreating(nextSongs.length === 0);
    await createActivity({
      userId,
      action: "deleted",
      entityType: "song",
      entityName: song.title,
      details: "Removed song",
    });
    await onWorkspaceRefresh?.();
  }

  const preview = marked.parse(draft.chord_chart || "_No chart yet._", { async: false });

  return (
    <div className="grid gap-4 md:grid-cols-[220px_1fr]">
      <aside className="panel p-4">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">Songs</h2>
          <button
            type="button"
            className="btn-primary"
            onClick={() => {
              setSelectedSongId(null);
              setDraft(emptyDraft);
              setIsCreating(true);
            }}
          >
            New
          </button>
        </div>
        <div className="mt-3 space-y-2">
          {localSongs.map((song) => (
            <button
              key={song.id}
              type="button"
              className={`w-full rounded-lg border px-3 py-2 text-left text-sm ${
                song.id === selectedSongId && !isCreating
                  ? "border-indigo-400 bg-indigo-500/10"
                  : "border-slate-700 bg-slate-900/50"
              }`}
              onClick={() => {
                setSelectedSongId(song.id);
                setDraft(toDraft(song));
                setIsCreating(false);
              }}
            >
              <p className="font-medium text-slate-100">{song.title}</p>
              <p className="text-xs text-slate-400">{song.key ?? "Key N/A"}</p>
            </button>
          ))}
        </div>
      </aside>

      <section className="space-y-4">
        {error ? <p className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">{error}</p> : null}
        <form className="panel space-y-3 p-4" onSubmit={saveSong}>
          <h2 className="text-lg font-semibold">{isCreating ? "Add Song" : `Edit ${selectedSong?.title ?? "Song"}`}</h2>
          <input
            className="input-field"
            placeholder="Title"
            value={draft.title}
            onChange={(event) => setDraft((prev) => ({ ...prev, title: event.target.value }))}
            required
          />
          <div className="grid gap-2 sm:grid-cols-2">
            <input
              className="input-field"
              placeholder="Key (optional)"
              value={draft.key}
              onChange={(event) => setDraft((prev) => ({ ...prev, key: event.target.value }))}
            />
            <input
              className="input-field"
              placeholder="Tempo (BPM)"
              type="number"
              min={1}
              value={draft.tempo}
              onChange={(event) => setDraft((prev) => ({ ...prev, tempo: event.target.value }))}
            />
          </div>
          <textarea
            className="input-field min-h-[180px]"
            placeholder="Chord chart in markdown"
            value={draft.chord_chart}
            onChange={(event) => setDraft((prev) => ({ ...prev, chord_chart: event.target.value }))}
          />
          <textarea
            className="input-field min-h-[90px]"
            placeholder="Notes (optional)"
            value={draft.notes}
            onChange={(event) => setDraft((prev) => ({ ...prev, notes: event.target.value }))}
          />
          <div className="flex flex-wrap gap-2">
            <button className="btn-primary" type="submit">
              {isCreating ? "Create Song" : "Save Song"}
            </button>
            {!isCreating && selectedSong ? (
              <button className="btn-danger" type="button" onClick={() => void deleteSong(selectedSong.id)}>
                Delete
              </button>
            ) : null}
          </div>
        </form>

        <section className="panel p-4">
          <h3 className="text-sm font-semibold text-slate-300">Chord Chart Preview</h3>
          <article
            className="prose prose-invert mt-3 max-w-none text-sm"
            dangerouslySetInnerHTML={{ __html: preview }}
          />
        </section>
      </section>
    </div>
  );
}
