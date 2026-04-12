import type { ProfileRow } from "@/types/database";

export function MemberBadge({
  profile,
  fallbackLabel = "Unassigned",
}: {
  profile?: Pick<ProfileRow, "display_name" | "color"> | null;
  fallbackLabel?: string;
}) {
  if (!profile) {
    return (
      <span className="inline-flex items-center rounded-full border border-slate-700 bg-slate-800 px-2 py-1 text-xs text-slate-300">
        {fallbackLabel}
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-slate-700 bg-slate-800 px-2 py-1 text-xs text-slate-200">
      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: profile.color }} />
      {profile.display_name}
    </span>
  );
}
