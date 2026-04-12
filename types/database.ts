export type GearStatus = "missing" | "found" | "loaded";

export interface Profile {
  id: string;
  display_name: string;
  color: string;
  created_at: string;
}

export interface Category {
  id: number;
  name: string;
  sort_order: number;
}

export interface GearItem {
  id: number;
  name: string;
  description: string | null;
  category_id: number;
  holder_id: string | null;
  created_at: string;
}

export interface Gig {
  id: number;
  name: string;
  venue: string;
  date: string;
  notes: string | null;
  is_active: boolean;
  created_at: string;
}

export interface GigGearStatus {
  id: number;
  gig_id: number;
  gear_item_id: number;
  status: GearStatus;
  marked_by: string | null;
  updated_at: string;
}

export interface Song {
  id: number;
  title: string;
  key: string | null;
  tempo: number | null;
  chord_chart: string;
  notes: string | null;
  created_at: string;
}

export interface Setlist {
  id: number;
  gig_id: number;
  created_at: string;
}

export interface SetlistItem {
  id: number;
  setlist_id: number;
  song_id: number;
  position: number;
}

export interface ActivityLog {
  id: number;
  user_id: string;
  action: string;
  entity_type: string;
  entity_name: string;
  details: string | null;
  created_at: string;
}

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: Profile;
        Insert: Omit<Profile, "created_at"> & { created_at?: string };
        Update: Partial<Omit<Profile, "id">>;
      };
      categories: {
        Row: Category;
        Insert: Omit<Category, "id">;
        Update: Partial<Omit<Category, "id">>;
      };
      gear_items: {
        Row: GearItem;
        Insert: Omit<GearItem, "id" | "created_at"> & { created_at?: string };
        Update: Partial<Omit<GearItem, "id" | "created_at">>;
      };
      gigs: {
        Row: Gig;
        Insert: Omit<Gig, "id" | "created_at"> & { created_at?: string };
        Update: Partial<Omit<Gig, "id" | "created_at">>;
      };
      gig_gear_status: {
        Row: GigGearStatus;
        Insert: Omit<GigGearStatus, "id" | "updated_at"> & { updated_at?: string };
        Update: Partial<Omit<GigGearStatus, "id" | "gig_id" | "gear_item_id">> & {
          updated_at?: string;
        };
      };
      songs: {
        Row: Song;
        Insert: Omit<Song, "id" | "created_at"> & { created_at?: string };
        Update: Partial<Omit<Song, "id" | "created_at">>;
      };
      setlists: {
        Row: Setlist;
        Insert: Omit<Setlist, "id" | "created_at"> & { created_at?: string };
        Update: Partial<Omit<Setlist, "id" | "created_at">>;
      };
      setlist_items: {
        Row: SetlistItem;
        Insert: Omit<SetlistItem, "id">;
        Update: Partial<Omit<SetlistItem, "id" | "setlist_id">>;
      };
      activity_log: {
        Row: ActivityLog;
        Insert: Omit<ActivityLog, "id" | "created_at"> & { created_at?: string };
        Update: Partial<Omit<ActivityLog, "id" | "user_id" | "created_at">>;
      };
    };
  };
}

export type ProfileRow = Database["public"]["Tables"]["profiles"]["Row"];
export type CategoryRow = Database["public"]["Tables"]["categories"]["Row"];
export type GearItemRow = Database["public"]["Tables"]["gear_items"]["Row"];
export type GigRow = Database["public"]["Tables"]["gigs"]["Row"];
export type GigGearStatusRow = Database["public"]["Tables"]["gig_gear_status"]["Row"];
export type SongRow = Database["public"]["Tables"]["songs"]["Row"];
export type SetlistRow = Database["public"]["Tables"]["setlists"]["Row"];
export type SetlistItemRow = Database["public"]["Tables"]["setlist_items"]["Row"];
export type ActivityLogRow = Database["public"]["Tables"]["activity_log"]["Row"];
