"use client";

import {
  DndContext,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { createActivity } from "@/lib/activity";
import { getSupabaseClient } from "@/lib/supabase";
import type { GigRow, SetlistItemRow, SetlistRow, SongRow } from "@/types/database";

interface SetlistsManagerProps {
  gigs: GigRow[];
  songs: SongRow[];
  setlists: SetlistRow[];
  setlistItems: SetlistItemRow[];
  userId: string;
  onWorkspaceRefresh?: () => Promise<void> | void;
}

interface SelectedSetlistState {
  setlist: SetlistRow;
  items: (SetlistItemRow & { song: SongRow | null })[];
}

function SortableSetlistItem({
  item,
  onDelete,
}: {
  item: SetlistItemRow & { song: SongRow | null };
  onDelete: (id: number) => Promise<void>;
}) {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id: item.id });
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <li
      ref={setNodeRef}
      style={style}
      className="flex items-center justify-between rounded-xl border border-slate-700 bg-slate-900/60 p-3"
    >
      <button
        type="button"
        className="mr-3 rounded-md bg-slate-700 px-2 py-1 text-xs text-slate-100"
        {...attributes}
        {...listeners}
      >
        Drag
      </button>
      <div className="flex-1">
        <p className="font-medium">{item.song?.title ?? "Unknown song"}</p>
        <p className="text-xs text-slate-400">Position {item.position}</p>
      </div>
      <div className="mr-3 text-sm font-semibold text-slate-300">#{item.position}</div>
      <button className="btn-danger" type="button" onClick={() => void onDelete(item.id)}>
        Remove
      </button>
    </li>
  );
}

export function SetlistsManager({
  gigs,
  songs,
  setlists,
  setlistItems,
  userId,
  onWorkspaceRefresh,
}: SetlistsManagerProps) {
  const supabase = getSupabaseClient();
  const [localSetlists, setLocalSetlists] = useState(setlists);
  const [localItems, setLocalItems] = useState(setlistItems);
  const [selectedSetlistId, setSelectedSetlistId] = useState<number | null>(
    setlists[0]?.id ?? null,
  );
  const [newGigId, setNewGigId] = useState<string>(gigs[0] ? String(gigs[0].id) : "");
  const [newSongId, setNewSongId] = useState<string>(songs[0] ? String(songs[0].id) : "");
  const [error, setError] = useState<string | null>(null);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

  useEffect(() => {
    setLocalSetlists(setlists);
  }, [setlists]);

  useEffect(() => {
    setLocalItems(setlistItems);
  }, [setlistItems]);

  const selectedState = useMemo<SelectedSetlistState | null>(() => {
    if (!selectedSetlistId) return null;
    const setlist = localSetlists.find((entry) => entry.id === selectedSetlistId);
    if (!setlist) return null;
    return {
      setlist,
      items: localItems
        .filter((entry) => entry.setlist_id === selectedSetlistId)
        .sort((a, b) => a.position - b.position)
        .map((entry) => ({
          ...entry,
          song: songs.find((song) => song.id === entry.song_id) ?? null,
        })),
    };
  }, [localSetlists, localItems, selectedSetlistId, songs]);

  async function createSetlist(event: FormEvent) {
    event.preventDefault();
    if (!newGigId) return;
    setError(null);
    const gig = gigs.find((entry) => entry.id === Number(newGigId));
    if (!gig) return;

    const { data, error: insertError } = await supabase
      .from("setlists")
      .insert({ gig_id: gig.id })
      .select("*")
      .single();
    if (insertError) {
      setError(insertError.message);
      return;
    }
    setLocalSetlists((prev) => [data, ...prev]);
    setSelectedSetlistId(data.id);
    await createActivity({
      userId,
      action: "added",
      entityType: "setlist",
      entityName: `Setlist for ${gig.name}`,
      details: `Created for ${gig.venue}`,
    });
    await onWorkspaceRefresh?.();
  }

  async function addSongToSetlist(event: FormEvent) {
    event.preventDefault();
    if (!selectedState || !newSongId) return;
    setError(null);
    const song = songs.find((entry) => entry.id === Number(newSongId));
    if (!song) return;
    const nextPosition =
      selectedState.items.length === 0
        ? 1
        : Math.max(...selectedState.items.map((entry) => entry.position)) + 1;
    const { data, error: insertError } = await supabase
      .from("setlist_items")
      .insert({
        setlist_id: selectedState.setlist.id,
        song_id: song.id,
        position: nextPosition,
      })
      .select("*")
      .single();
    if (insertError) {
      setError(insertError.message);
      return;
    }
    setLocalItems((prev) => [...prev, data]);
    await createActivity({
      userId,
      action: "added",
      entityType: "setlist",
      entityName: song.title,
      details: `Added to setlist #${selectedState.setlist.id}`,
    });
    await onWorkspaceRefresh?.();
  }

  async function removeItem(itemId: number) {
    setError(null);
    const item = localItems.find((entry) => entry.id === itemId);
    if (!item) return;
    const song = songs.find((entry) => entry.id === item.song_id);
    const { error: deleteError } = await supabase.from("setlist_items").delete().eq("id", itemId);
    if (deleteError) {
      setError(deleteError.message);
      return;
    }
    setLocalItems((prev) => prev.filter((entry) => entry.id !== itemId));
    await createActivity({
      userId,
      action: "deleted",
      entityType: "setlist",
      entityName: song?.title ?? "Song",
      details: "Removed from setlist",
    });
    await onWorkspaceRefresh?.();
  }

  async function reorderSetlist(items: SetlistItemRow[]) {
    for (const item of items) {
      await supabase
        .from("setlist_items")
        .update({ position: item.position })
        .eq("id", item.id);
    }
  }

  async function handleDragEnd(event: DragEndEvent) {
    if (!selectedState) return;
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = selectedState.items.findIndex((item) => item.id === active.id);
    const newIndex = selectedState.items.findIndex((item) => item.id === over.id);
    if (oldIndex < 0 || newIndex < 0) return;
    const moved = arrayMove(selectedState.items, oldIndex, newIndex).map((item, index) => ({
      id: item.id,
      setlist_id: item.setlist_id,
      song_id: item.song_id,
      position: index + 1,
    }));

    setLocalItems((prev) => {
      const withoutCurrent = prev.filter((entry) => entry.setlist_id !== selectedState.setlist.id);
      return [...withoutCurrent, ...moved];
    });
    await reorderSetlist(moved);
    await createActivity({
      userId,
      action: "updated",
      entityType: "setlist",
      entityName: `Setlist #${selectedState.setlist.id}`,
      details: "Reordered songs",
    });
    await onWorkspaceRefresh?.();
  }

  const gigById = useMemo(() => new Map(gigs.map((gig) => [gig.id, gig])), [gigs]);

  return (
    <div className="space-y-4">
      {error ? <p className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">{error}</p> : null}

      <section className="panel p-4">
        <h3 className="text-base font-semibold">Create Setlist</h3>
        <form className="mt-3 space-y-2" onSubmit={createSetlist}>
          <select className="input-field" value={newGigId} onChange={(event) => setNewGigId(event.target.value)}>
            {gigs.map((gig) => (
              <option key={gig.id} value={gig.id}>
                {gig.name} — {gig.venue}
              </option>
            ))}
          </select>
          <button className="btn-primary" type="submit">
            Create Setlist
          </button>
        </form>
      </section>

      <section className="panel p-4">
        <label className="mb-2 block text-sm text-slate-300">Choose setlist</label>
        <select
          className="input-field"
          value={selectedSetlistId ?? ""}
          onChange={(event) => setSelectedSetlistId(event.target.value ? Number(event.target.value) : null)}
        >
          <option value="">Select setlist</option>
          {localSetlists.map((setlist) => {
            const gig = gigById.get(setlist.gig_id);
            return (
              <option key={setlist.id} value={setlist.id}>
                #{setlist.id} — {gig?.name ?? "Unknown gig"}
              </option>
            );
          })}
        </select>
      </section>

      {selectedState ? (
        <section className="panel p-4 space-y-4">
          <header>
            <h3 className="text-base font-semibold">
              Setlist #{selectedState.setlist.id} ({gigById.get(selectedState.setlist.gig_id)?.name ?? "Unknown gig"})
            </h3>
            <p className="text-sm text-slate-400">Drag songs to reorder.</p>
          </header>

          <form className="flex gap-2" onSubmit={addSongToSetlist}>
            <select className="input-field" value={newSongId} onChange={(event) => setNewSongId(event.target.value)}>
              {songs.map((song) => (
                <option key={song.id} value={song.id}>
                  {song.title}
                </option>
              ))}
            </select>
            <button className="btn-primary" type="submit">
              Add song
            </button>
          </form>

          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={(event) => void handleDragEnd(event)}>
            <SortableContext items={selectedState.items.map((item) => item.id)} strategy={verticalListSortingStrategy}>
              <ul className="space-y-2">
                {selectedState.items.map((item) => (
                  <SortableSetlistItem key={item.id} item={item} onDelete={removeItem} />
                ))}
                {selectedState.items.length === 0 ? (
                  <li className="rounded-lg border border-dashed border-slate-700 p-4 text-sm text-slate-400">
                    No songs in this setlist yet.
                  </li>
                ) : null}
              </ul>
            </SortableContext>
          </DndContext>
        </section>
      ) : (
        <section className="panel p-4">
          <p className="text-sm text-slate-400">Pick a setlist to view and reorder songs.</p>
        </section>
      )}
    </div>
  );
}
