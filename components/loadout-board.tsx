"use client";

import { useEffect, useMemo, useState } from "react";
import { createActivity } from "@/lib/activity";
import { getSupabaseClient } from "@/lib/supabase";
import type { GearStatus, GigGearStatusRow, GigRow, GearItemRow, ProfileRow } from "@/types/database";
import { MemberBadge } from "./member-badge";
import { MemberFilterDropdown } from "./member-filter-dropdown";

interface LoadoutBoardProps {
  activeGig: GigRow | null;
  gigs: GigRow[];
  gearItems: GearItemRow[];
  statusRows: GigGearStatusRow[];
  members: ProfileRow[];
  user: ProfileRow;
  memberFilterId: string;
  onMemberFilterChange: (memberId: string) => void;
  onWorkspaceRefresh?: () => Promise<void> | void;
}

interface StatusRowWithMarker extends GigGearStatusRow {
  marker: ProfileRow | null;
}

const statusOptions: GearStatus[] = ["missing", "not_needed", "found", "loaded"];

const statusLabel: Record<GearStatus, string> = {
  missing: "❌ Missing",
  not_needed: "➖ Not Needed",
  found: "✋ Found",
  loaded: "✅ Loaded",
};

const statusStyles: Record<GearStatus, string> = {
  missing: "border-red-500/40 bg-red-500/10 text-red-200",
  not_needed: "border-slate-500/40 bg-slate-600/20 text-slate-200",
  found: "border-yellow-500/40 bg-yellow-500/10 text-yellow-100",
  loaded: "border-green-500/40 bg-green-500/10 text-green-200",
};

export function LoadoutBoard({
  activeGig,
  gigs,
  gearItems,
  statusRows,
  members,
  user,
  memberFilterId,
  onMemberFilterChange,
  onWorkspaceRefresh,
}: LoadoutBoardProps) {
  const supabase = getSupabaseClient();
  const [localGigs, setLocalGigs] = useState(gigs);
  const [localActiveGig, setLocalActiveGig] = useState<GigRow | null>(activeGig);
  const [newGig, setNewGig] = useState({ name: "", venue: "", date: "", notes: "" });
  const [error, setError] = useState<string | null>(null);
  const [openStatusItemId, setOpenStatusItemId] = useState<number | null>(null);
  const [statuses, setStatuses] = useState<StatusRowWithMarker[]>(() =>
    statusRows.map((row) => ({
      ...row,
      marker: members.find((member) => member.id === row.marked_by) ?? null,
    })),
  );

  useEffect(() => {
    setLocalGigs(gigs);
  }, [gigs]);

  useEffect(() => {
    setLocalActiveGig(activeGig);
  }, [activeGig]);

  useEffect(() => {
    setStatuses(
      statusRows.map((row) => ({
        ...row,
        marker: members.find((member) => member.id === row.marked_by) ?? null,
      })),
    );
  }, [members, statusRows]);

  const statusByItem = useMemo(() => {
    if (!localActiveGig) return new Map<number, StatusRowWithMarker>();
    return new Map(
      statuses
        .filter((status) => status.gig_id === localActiveGig.id)
        .map((status) => [status.gear_item_id, status] as const),
    );
  }, [localActiveGig, statuses]);

  const requiredItemCount = useMemo(() => {
    if (!localActiveGig) return 0;
    return gearItems.filter((item) => statusByItem.get(item.id)?.status !== "not_needed").length;
  }, [gearItems, localActiveGig, statusByItem]);

  const loadedCount = useMemo(() => {
    if (!localActiveGig) return 0;
    return gearItems.filter((item) => {
      const status = statusByItem.get(item.id)?.status;
      return status !== "not_needed" && status === "loaded";
    }).length;
  }, [gearItems, localActiveGig, statusByItem]);

  useEffect(() => {
    if (!localActiveGig) return;
    const channel = supabase
      .channel(`gig-status-${localActiveGig.id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "gig_gear_status", filter: `gig_id=eq.${localActiveGig.id}` },
        (payload) => {
          const next = payload.new as GigGearStatusRow | null;
          const old = payload.old as GigGearStatusRow | null;
          setStatuses((prev) => {
            if (payload.eventType === "DELETE" && old) {
              return prev.filter((entry) => entry.id !== old.id);
            }
            if (!next) return prev;
            const marker = members.find((member) => member.id === next.marked_by) ?? null;
            const withMarker: StatusRowWithMarker = { ...next, marker };
            const index = prev.findIndex((entry) => entry.id === next.id);
            if (index === -1) return [...prev, withMarker];
            return prev.map((entry, idx) => (idx === index ? withMarker : entry));
          });
        },
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [localActiveGig, members, supabase]);

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent | TouchEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target) return;
      if (target.closest("[data-status-menu-container='true']")) {
        return;
      }
      setOpenStatusItemId(null);
    };

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("touchstart", handleOutsideClick);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("touchstart", handleOutsideClick);
    };
  }, []);

  async function createGig() {
    if (!newGig.name.trim() || !newGig.venue.trim() || !newGig.date) return;
    setError(null);
    const { data, error: insertError } = await supabase
      .from("gigs")
      .insert({
        name: newGig.name.trim(),
        venue: newGig.venue.trim(),
        date: newGig.date,
        notes: newGig.notes.trim() || null,
        is_active: false,
      })
      .select("*")
      .single();
    if (insertError) {
      setError(insertError.message);
      return;
    }
    setLocalGigs((prev) => [data, ...prev]);
    setNewGig({ name: "", venue: "", date: "", notes: "" });
    await createActivity({
      userId: user.id,
      action: "added",
      entityType: "gig",
      entityName: data.name,
      details: `Created gig at ${data.venue}`,
    });
    await onWorkspaceRefresh?.();
  }

  async function activateGig(gigId: number) {
    setError(null);
    const target = localGigs.find((gig) => gig.id === gigId);
    if (!target) return;

    const { error: deactivateError } = await supabase.from("gigs").update({ is_active: false }).neq("id", gigId);
    if (deactivateError) {
      setError(deactivateError.message);
      return;
    }
    const { data, error: activateError } = await supabase
      .from("gigs")
      .update({ is_active: true })
      .eq("id", gigId)
      .select("*")
      .single();
    if (activateError) {
      setError(activateError.message);
      return;
    }
    setLocalGigs((prev) => prev.map((gig) => (gig.id === data.id ? data : { ...gig, is_active: false })));
    setLocalActiveGig(data);
    await createActivity({
      userId: user.id,
      action: "updated",
      entityType: "gig",
      entityName: data.name,
      details: "Set as active gig",
    });
    await onWorkspaceRefresh?.();
  }

  async function setStatus(item: GearItemRow, nextStatus: GearStatus) {
    if (!localActiveGig) return;
    setError(null);
    const current = statusByItem.get(item.id);
    const previousStatus = current?.status ?? "missing";
    if (previousStatus === nextStatus) {
      setOpenStatusItemId(null);
      return;
    }

    const payload = {
      gig_id: localActiveGig.id,
      gear_item_id: item.id,
      status: nextStatus,
      marked_by: user.id,
      updated_at: new Date().toISOString(),
    };

    const { data, error: upsertError } = await supabase
      .from("gig_gear_status")
      .upsert(payload, { onConflict: "gig_id,gear_item_id" })
      .select("*")
      .single();
    if (upsertError) {
      setError(upsertError.message);
      return;
    }
    const nextRow: StatusRowWithMarker = { ...data, marker: user };
    setStatuses((prev) => {
      const index = prev.findIndex((entry) => entry.id === nextRow.id);
      if (index === -1) return [...prev, nextRow];
      return prev.map((entry, idx) => (idx === index ? nextRow : entry));
    });
    await createActivity({
      userId: user.id,
      action: "status_change",
      entityType: "gig_gear_status",
      entityName: item.name,
      details: `Status changed from ${previousStatus} to ${nextStatus} for ${localActiveGig.name}`,
    });
    setOpenStatusItemId(null);
  }

  const progress = requiredItemCount > 0 ? Math.round((loadedCount / requiredItemCount) * 100) : 0;

  const visibleItems = useMemo(() => {
    if (memberFilterId === "all") {
      return gearItems;
    }
    return gearItems.filter((item) => {
      const status = statusByItem.get(item.id);
      if (!status || status.marked_by !== memberFilterId) {
        return false;
      }
      return status.status === "found" || status.status === "loaded";
    });
  }, [gearItems, memberFilterId, statusByItem]);

  return (
    <div className="space-y-4">
      <section className="panel p-4">
        <h2 className="text-lg font-semibold">Gig Check</h2>
        <p className="mt-1 text-sm text-slate-400">Mark gear readiness together before the next show.</p>
        <div className="mt-3">
          <MemberFilterDropdown
            members={members}
            value={memberFilterId}
            onChange={onMemberFilterChange}
          />
        </div>
      </section>

      <section className="panel p-4">
        <h2 className="text-lg font-semibold">Gigs</h2>
        <p className="mt-1 text-sm text-slate-400">Create gigs and choose which one is currently active.</p>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <input
            className="input-field"
            placeholder="Gig name"
            value={newGig.name}
            onChange={(event) => setNewGig((prev) => ({ ...prev, name: event.target.value }))}
          />
          <input
            className="input-field"
            placeholder="Venue"
            value={newGig.venue}
            onChange={(event) => setNewGig((prev) => ({ ...prev, venue: event.target.value }))}
          />
          <input
            className="input-field"
            type="date"
            value={newGig.date}
            onChange={(event) => setNewGig((prev) => ({ ...prev, date: event.target.value }))}
          />
          <input
            className="input-field"
            placeholder="Notes (optional)"
            value={newGig.notes}
            onChange={(event) => setNewGig((prev) => ({ ...prev, notes: event.target.value }))}
          />
        </div>
        <button className="btn-primary mt-3" type="button" onClick={() => void createGig()}>
          Create Gig
        </button>

        <div className="mt-4 space-y-2">
          {localGigs.map((gig) => (
            <div key={gig.id} className="flex items-center justify-between rounded-xl border border-slate-700 p-3">
              <div>
                <p className="font-medium">{gig.name}</p>
                <p className="text-xs text-slate-400">
                  {gig.venue} • {gig.date}
                </p>
              </div>
              {gig.is_active ? (
                <span className="rounded-full bg-green-500/20 px-3 py-1 text-xs text-green-200">Active</span>
              ) : (
                <button className="btn-secondary" type="button" onClick={() => void activateGig(gig.id)}>
                  Set Active
                </button>
              )}
            </div>
          ))}
        </div>
      </section>

      {error ? <p className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">{error}</p> : null}

      <section className="panel p-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">{localActiveGig ? localActiveGig.name : "No active gig"}</h2>
          <p className="text-sm text-slate-400">
            {loadedCount} / {requiredItemCount} loaded
          </p>
        </div>
        <div className="mt-3 h-3 rounded-full bg-slate-800">
          <div className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-emerald-500" style={{ width: `${progress}%` }} />
        </div>
        <p className="mt-2 text-xs text-slate-400">{progress}% complete</p>

        {!localActiveGig ? (
          <p className="mt-4 rounded-lg border border-slate-700 p-3 text-sm text-slate-300">
            Set a gig as active to begin tracking gig check status.
          </p>
        ) : (
          <div className="mt-4 space-y-2">
            {visibleItems.map((item) => {
              const status = statusByItem.get(item.id);
              const currentStatus = status?.status ?? "missing";
              return (
                <article
                  key={item.id}
                  data-status-menu-container="true"
                  className={`relative w-full rounded-xl border p-3 text-left ${statusStyles[currentStatus]}`}
                >
                  <button
                    type="button"
                    className="w-full text-left"
                    onClick={(event) => {
                      event.preventDefault();
                      event.stopPropagation();
                      setOpenStatusItemId((prev) => (prev === item.id ? null : item.id));
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="font-semibold">{item.name}</p>
                        <p className="text-xs uppercase tracking-wide">{statusLabel[currentStatus]}</p>
                      </div>
                      {status?.marker ? <MemberBadge profile={status.marker} /> : <span className="text-xs text-slate-200">Tap to set status</span>}
                    </div>
                  </button>

                  {openStatusItemId === item.id ? (
                    <div className="absolute left-3 right-3 top-[calc(100%+0.35rem)] z-20 rounded-xl border border-slate-700 bg-slate-900 p-2 shadow-xl shadow-black/40">
                      <div className="space-y-1">
                        {statusOptions.map((option) => {
                          const isActive = option === currentStatus;
                          return (
                            <button
                              key={option}
                              type="button"
                              className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm transition ${
                                isActive
                                  ? "bg-slate-700 text-white"
                                  : "text-slate-200 hover:bg-slate-800"
                              }`}
                              onClick={(event) => {
                                event.preventDefault();
                                event.stopPropagation();
                                void setStatus(item, option);
                              }}
                            >
                              <span>{statusLabel[option]}</span>
                              {isActive ? <span className="text-xs text-sky-300">Current</span> : null}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ) : null}
                </article>
              );
            })}
            {visibleItems.length === 0 ? (
              <p className="rounded-lg border border-slate-700 p-3 text-sm text-slate-400">
                No items match the selected member filter.
              </p>
            ) : null}
          </div>
        )}
      </section>
    </div>
  );
}
