"use client";

import { FormEvent, useEffect, useState } from "react";
import { createActivity } from "@/lib/activity";
import { getSupabaseClient } from "@/lib/supabase";
import type { RehearsalRow } from "@/types/database";

interface RehearsalSchedulerProps {
  rehearsals: RehearsalRow[];
  userId: string;
  onWorkspaceRefresh?: () => Promise<void> | void;
}

interface RehearsalDraft {
  title: string;
  date: string;
  start_time: string;
  end_time: string;
  location: string;
  notes: string;
}

const emptyDraft: RehearsalDraft = {
  title: "",
  date: "",
  start_time: "",
  end_time: "",
  location: "",
  notes: "",
};

function toDraft(rehearsal?: RehearsalRow): RehearsalDraft {
  if (!rehearsal) return emptyDraft;
  return {
    title: rehearsal.title,
    date: rehearsal.date,
    start_time: rehearsal.start_time ?? "",
    end_time: rehearsal.end_time ?? "",
    location: rehearsal.location ?? "",
    notes: rehearsal.notes ?? "",
  };
}

function formatDate(dateStr: string) {
  const [year, month, day] = dateStr.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function formatTime(timeStr: string | null) {
  if (!timeStr) return null;
  const [hours, minutes] = timeStr.split(":").map(Number);
  const date = new Date();
  date.setHours(hours, minutes);
  return date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
}

function isUpcoming(dateStr: string) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const [year, month, day] = dateStr.split("-").map(Number);
  const rehearsalDate = new Date(year, month - 1, day);
  return rehearsalDate >= today;
}

export function RehearsalScheduler({ rehearsals, userId, onWorkspaceRefresh }: RehearsalSchedulerProps) {
  const supabase = getSupabaseClient();
  const [localRehearsals, setLocalRehearsals] = useState(rehearsals);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [draft, setDraft] = useState<RehearsalDraft>(emptyDraft);
  const [isCreating, setIsCreating] = useState(false);
  const [showPast, setShowPast] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setLocalRehearsals(rehearsals);
  }, [rehearsals]);

  const upcoming = localRehearsals
    .filter((r) => isUpcoming(r.date))
    .sort((a, b) => a.date.localeCompare(b.date));

  const past = localRehearsals
    .filter((r) => !isUpcoming(r.date))
    .sort((a, b) => b.date.localeCompare(a.date));

  const selectedRehearsal = localRehearsals.find((r) => r.id === selectedId) ?? null;

  function startNew() {
    setSelectedId(null);
    setDraft(emptyDraft);
    setIsCreating(true);
    setError(null);
  }

  function selectRehearsal(rehearsal: RehearsalRow) {
    setSelectedId(rehearsal.id);
    setDraft(toDraft(rehearsal));
    setIsCreating(false);
    setError(null);
  }

  async function saveRehearsal(event: FormEvent) {
    event.preventDefault();
    if (!draft.title.trim() || !draft.date) return;
    setSaving(true);
    setError(null);

    const payload = {
      title: draft.title.trim(),
      date: draft.date,
      start_time: draft.start_time || null,
      end_time: draft.end_time || null,
      location: draft.location.trim() || null,
      notes: draft.notes.trim() || null,
      created_by: userId,
    };

    if (isCreating || !selectedRehearsal) {
      const { data, error: insertError } = await supabase
        .from("rehearsals")
        .insert(payload)
        .select("*")
        .single();
      if (insertError) {
        setError(insertError.message);
        setSaving(false);
        return;
      }
      setLocalRehearsals((prev) => [...prev, data]);
      setSelectedId(data.id);
      setDraft(toDraft(data));
      setIsCreating(false);
      await createActivity({
        userId,
        action: "added",
        entityType: "rehearsal",
        entityName: data.title,
        details: `Scheduled for ${formatDate(data.date)}`,
      });
      await onWorkspaceRefresh?.();
    } else {
      const { data, error: updateError } = await supabase
        .from("rehearsals")
        .update(payload)
        .eq("id", selectedRehearsal.id)
        .select("*")
        .single();
      if (updateError) {
        setError(updateError.message);
        setSaving(false);
        return;
      }
      setLocalRehearsals((prev) => prev.map((r) => (r.id === data.id ? data : r)));
      setDraft(toDraft(data));
      await createActivity({
        userId,
        action: "updated",
        entityType: "rehearsal",
        entityName: data.title,
        details: `Rescheduled to ${formatDate(data.date)}`,
      });
      await onWorkspaceRefresh?.();
    }

    setSaving(false);
  }

  async function deleteRehearsal(id: number) {
    const rehearsal = localRehearsals.find((r) => r.id === id);
    if (!rehearsal) return;
    setError(null);

    const { error: deleteError } = await supabase.from("rehearsals").delete().eq("id", id);
    if (deleteError) {
      setError(deleteError.message);
      return;
    }

    const next = localRehearsals.filter((r) => r.id !== id);
    setLocalRehearsals(next);
    setSelectedId(null);
    setDraft(emptyDraft);
    setIsCreating(false);

    await createActivity({
      userId,
      action: "deleted",
      entityType: "rehearsal",
      entityName: rehearsal.title,
      details: "Removed rehearsal",
    });
    await onWorkspaceRefresh?.();
  }

  const listSection = (items: RehearsalRow[], label: string) =>
    items.length > 0 ? (
      <div className="space-y-1">
        <p className="px-1 text-xs font-semibold uppercase tracking-wider text-slate-500">{label}</p>
        {items.map((r) => (
          <button
            key={r.id}
            type="button"
            className={`w-full rounded-lg border px-3 py-2 text-left text-sm transition ${
              r.id === selectedId && !isCreating
                ? "border-indigo-400 bg-indigo-500/10"
                : "border-slate-700 bg-slate-900/50 hover:border-slate-600"
            }`}
            onClick={() => selectRehearsal(r)}
          >
            <p className="font-medium text-slate-100">{r.title}</p>
            <p className="text-xs text-slate-400">{formatDate(r.date)}</p>
            {r.location ? <p className="text-xs text-slate-500">{r.location}</p> : null}
          </button>
        ))}
      </div>
    ) : null;

  return (
    <div className="grid gap-4 md:grid-cols-[240px_1fr]">
      {/* Sidebar */}
      <aside className="panel p-4 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">Rehearsals</h2>
          <button type="button" className="btn-primary" onClick={startNew}>
            New
          </button>
        </div>

        {upcoming.length === 0 && past.length === 0 ? (
          <p className="text-sm text-slate-400">No rehearsals yet.</p>
        ) : (
          <div className="space-y-4">
            {upcoming.length > 0
              ? listSection(upcoming, "Upcoming")
              : <p className="text-xs text-slate-500">No upcoming rehearsals.</p>}

            {past.length > 0 ? (
              <div className="space-y-1">
                <button
                  type="button"
                  className="flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-slate-500 hover:text-slate-300 transition"
                  onClick={() => setShowPast((v) => !v)}
                >
                  <span>{showPast ? "▾" : "▸"}</span> Past ({past.length})
                </button>
                {showPast ? listSection(past, "") : null}
              </div>
            ) : null}
          </div>
        )}
      </aside>

      {/* Form panel */}
      <section className="space-y-4">
        {error ? (
          <p className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">{error}</p>
        ) : null}

        {isCreating || selectedRehearsal ? (
          <form className="panel space-y-3 p-4" onSubmit={saveRehearsal}>
            <h2 className="text-lg font-semibold">
              {isCreating ? "Schedule Rehearsal" : `Edit — ${selectedRehearsal?.title}`}
            </h2>

            <input
              className="input-field"
              placeholder="Title (e.g. Weekly Practice)"
              value={draft.title}
              onChange={(e) => setDraft((prev) => ({ ...prev, title: e.target.value }))}
              required
            />

            <div className="grid gap-2 sm:grid-cols-3">
              <div className="sm:col-span-3 space-y-1">
                <label className="text-xs text-slate-400">Date</label>
                <input
                  className="input-field"
                  type="date"
                  value={draft.date}
                  onChange={(e) => setDraft((prev) => ({ ...prev, date: e.target.value }))}
                  required
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-slate-400">Start time</label>
                <input
                  className="input-field"
                  type="time"
                  value={draft.start_time}
                  onChange={(e) => setDraft((prev) => ({ ...prev, start_time: e.target.value }))}
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-slate-400">End time</label>
                <input
                  className="input-field"
                  type="time"
                  value={draft.end_time}
                  onChange={(e) => setDraft((prev) => ({ ...prev, end_time: e.target.value }))}
                />
              </div>
            </div>

            <input
              className="input-field"
              placeholder="Location (optional)"
              value={draft.location}
              onChange={(e) => setDraft((prev) => ({ ...prev, location: e.target.value }))}
            />

            <textarea
              className="input-field min-h-[100px]"
              placeholder="Notes (optional) — agenda, focus areas, etc."
              value={draft.notes}
              onChange={(e) => setDraft((prev) => ({ ...prev, notes: e.target.value }))}
            />

            <div className="flex flex-wrap gap-2">
              <button className="btn-primary" type="submit" disabled={saving}>
                {saving ? "Saving…" : isCreating ? "Schedule" : "Save Changes"}
              </button>
              {!isCreating && selectedRehearsal ? (
                <button
                  className="btn-danger"
                  type="button"
                  onClick={() => void deleteRehearsal(selectedRehearsal.id)}
                >
                  Delete
                </button>
              ) : null}
              <button
                type="button"
                className="btn-secondary"
                onClick={() => {
                  setIsCreating(false);
                  setSelectedId(null);
                  setDraft(emptyDraft);
                }}
              >
                Cancel
              </button>
            </div>
          </form>
        ) : (
          /* Detail / empty state */
          <div className="panel p-6 flex flex-col items-center justify-center text-center gap-3 min-h-[200px]">
            <p className="text-slate-400 text-sm">Select a rehearsal to edit, or schedule a new one.</p>
            <button type="button" className="btn-primary" onClick={startNew}>
              Schedule Rehearsal
            </button>
          </div>
        )}

        {/* Upcoming detail card */}
        {!isCreating && selectedRehearsal ? (
          <section className="panel p-4 space-y-2">
            <h3 className="text-sm font-semibold text-slate-300">Details</h3>
            <p className="text-slate-100 font-medium">{selectedRehearsal.title}</p>
            <p className="text-sm text-slate-400">{formatDate(selectedRehearsal.date)}</p>
            {(selectedRehearsal.start_time || selectedRehearsal.end_time) ? (
              <p className="text-sm text-slate-400">
                {formatTime(selectedRehearsal.start_time)}
                {selectedRehearsal.end_time ? ` – ${formatTime(selectedRehearsal.end_time)}` : ""}
              </p>
            ) : null}
            {selectedRehearsal.location ? (
              <p className="text-sm text-slate-400">📍 {selectedRehearsal.location}</p>
            ) : null}
            {selectedRehearsal.notes ? (
              <p className="text-sm text-slate-300 whitespace-pre-wrap border-t border-slate-700 pt-2 mt-2">
                {selectedRehearsal.notes}
              </p>
            ) : null}
          </section>
        ) : null}
      </section>
    </div>
  );
}
