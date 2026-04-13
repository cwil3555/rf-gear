export type GearStatus = "missing" | "not_needed" | "found" | "loaded";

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

export interface Rehearsal {
  id: number;
  title: string;
  date: string;
  start_time: string | null;
  end_time: string | null;
  location: string | null;
  notes: string | null;
  created_by: string;
  created_at: string;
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
    Enums: {
      gear_status: GearStatus;
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    CompositeTypes: Record<string, never>;
    Tables: {
      profiles: {
        Row: Profile;
        Insert: Omit<Profile, "created_at"> & { created_at?: string };
        Update: Partial<Omit<Profile, "id">>;
        Relationships: [];
      };
      categories: {
        Row: Category;
        Insert: Omit<Category, "id">;
        Update: Partial<Omit<Category, "id">>;
        Relationships: [];
      };
      gear_items: {
        Row: GearItem;
        Insert: Omit<GearItem, "id" | "created_at"> & { created_at?: string };
        Update: Partial<Omit<GearItem, "id" | "created_at">>;
        Relationships: [
          {
            foreignKeyName: "gear_items_category_id_fkey";
            columns: ["category_id"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "gear_items_holder_id_fkey";
            columns: ["holder_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      gigs: {
        Row: Gig;
        Insert: Omit<Gig, "id" | "created_at"> & { created_at?: string };
        Update: Partial<Omit<Gig, "id" | "created_at">>;
        Relationships: [];
      };
      gig_gear_status: {
        Row: GigGearStatus;
        Insert: Omit<GigGearStatus, "id" | "updated_at"> & { updated_at?: string };
        Update: Partial<Omit<GigGearStatus, "id" | "gig_id" | "gear_item_id">> & {
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "gig_gear_status_gig_id_fkey";
            columns: ["gig_id"];
            isOneToOne: false;
            referencedRelation: "gigs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "gig_gear_status_gear_item_id_fkey";
            columns: ["gear_item_id"];
            isOneToOne: false;
            referencedRelation: "gear_items";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "gig_gear_status_marked_by_fkey";
            columns: ["marked_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      songs: {
        Row: Song;
        Insert: Omit<Song, "id" | "created_at"> & { created_at?: string };
        Update: Partial<Omit<Song, "id" | "created_at">>;
        Relationships: [];
      };
      setlists: {
        Row: Setlist;
        Insert: Omit<Setlist, "id" | "created_at"> & { created_at?: string };
        Update: Partial<Omit<Setlist, "id" | "created_at">>;
        Relationships: [
          {
            foreignKeyName: "setlists_gig_id_fkey";
            columns: ["gig_id"];
            isOneToOne: false;
            referencedRelation: "gigs";
            referencedColumns: ["id"];
          },
        ];
      };
      setlist_items: {
        Row: SetlistItem;
        Insert: Omit<SetlistItem, "id">;
        Update: Partial<Omit<SetlistItem, "id" | "setlist_id">>;
        Relationships: [
          {
            foreignKeyName: "setlist_items_setlist_id_fkey";
            columns: ["setlist_id"];
            isOneToOne: false;
            referencedRelation: "setlists";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "setlist_items_song_id_fkey";
            columns: ["song_id"];
            isOneToOne: false;
            referencedRelation: "songs";
            referencedColumns: ["id"];
          },
        ];
      };
      rehearsals: {
        Row: Rehearsal;
        Insert: Omit<Rehearsal, "id" | "created_at"> & { created_at?: string };
        Update: Partial<Omit<Rehearsal, "id" | "created_at">>;
        Relationships: [
          {
            foreignKeyName: "rehearsals_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      activity_log: {
        Row: ActivityLog;
        Insert: Omit<ActivityLog, "id" | "created_at"> & { created_at?: string };
        Update: Partial<Omit<ActivityLog, "id" | "user_id" | "created_at">>;
        Relationships: [
          {
            foreignKeyName: "activity_log_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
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
export type RehearsalRow = Database["public"]["Tables"]["rehearsals"]["Row"];
export type ActivityLogRow = Database["public"]["Tables"]["activity_log"]["Row"];
