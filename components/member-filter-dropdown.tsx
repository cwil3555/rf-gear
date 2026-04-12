"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { ProfileRow } from "@/types/database";
import { ColorDot } from "./color-dot";

interface MemberFilterDropdownProps {
  members: ProfileRow[];
  value: string;
  onChange: (value: string) => void;
  allLabel?: string;
}

export function MemberFilterDropdown({
  members,
  value,
  onChange,
  allLabel = "All Members",
}: MemberFilterDropdownProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const selectedMember = useMemo(
    () => members.find((member) => member.id === value) ?? null,
    [members, value],
  );

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener("mousedown", handlePointerDown);
    return () => window.removeEventListener("mousedown", handlePointerDown);
  }, [open]);

  const selectValue = (nextValue: string) => {
    onChange(nextValue);
    setOpen(false);
  };

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        className="input-field flex w-full items-center justify-between gap-2 text-left"
        onClick={() => setOpen((prev) => !prev)}
      >
        <span className="flex items-center gap-2">
          {selectedMember ? <ColorDot color={selectedMember.color} size="sm" /> : null}
          <span>{selectedMember ? selectedMember.display_name : allLabel}</span>
        </span>
        <span className="text-xs text-slate-400">{open ? "▲" : "▼"}</span>
      </button>

      {open ? (
        <div className="absolute z-40 mt-2 w-full rounded-xl border border-slate-700 bg-slate-900 p-1 shadow-lg shadow-black/40">
          <button
            type="button"
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-slate-200 hover:bg-slate-800"
            onClick={() => selectValue("all")}
          >
            {allLabel}
          </button>
          {members.map((member) => (
            <button
              key={member.id}
              type="button"
              className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-slate-200 hover:bg-slate-800"
              onClick={() => selectValue(member.id)}
            >
              <ColorDot color={member.color} size="sm" />
              {member.display_name}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
