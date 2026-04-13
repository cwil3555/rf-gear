export const APP_NAME = "Running From Gear";
export const APP_TABS = [
  { id: "gear", route: "/gear", label: "Gear" },
  { id: "gigcheck", route: "/gigcheck", label: "Gig Check" },
  { id: "songs", route: "/songs", label: "Songs" },
  { id: "setlists", route: "/setlists", label: "Setlists" },
  { id: "rehearsals", route: "/rehearsals", label: "Rehearsals" },
  { id: "activity", route: "/activity", label: "Activity" },
] as const;

export type AppTabId = (typeof APP_TABS)[number]["id"];
export const DEFAULT_TAB_ID: AppTabId = "gear";

export const COLOR_PALETTE = [
  "#EF4444", // red
  "#3B82F6", // blue
  "#22C55E", // green
  "#F97316", // orange
  "#A855F7", // purple
] as const;
