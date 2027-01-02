export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type UserRole = "Admin" | "Creator" | "Viewer" | "Pending";

export type PedigreeType =
  | "Pure-blood"
  | "Half-blood"
  | "Muggle-born"
  | "Squib"
  | "Muggle"
  | "Unknown";

export type HouseType =
  | "Gryffindor"
  | "Slytherin"
  | "Ravenclaw"
  | "Hufflepuff"
  | "None";

export interface Database {
  public: {
    Tables: {
      users: {
        Row: {
          user_id: string;
          display_name: string;
          role: UserRole;
          is_profile_initialized: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          display_name: string;
          role?: UserRole;
          is_profile_initialized?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          user_id?: string;
          display_name?: string;
          role?: UserRole;
          is_profile_initialized?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      families: {
        Row: {
          family_id: string;
          name: string;
          reading: string | null;
          pedigree: PedigreeType | null;
          motto: string | null;
          description: string | null;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          family_id?: string;
          name: string;
          reading?: string | null;
          pedigree?: PedigreeType | null;
          motto?: string | null;
          description?: string | null;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          family_id?: string;
          name?: string;
          reading?: string | null;
          pedigree?: PedigreeType | null;
          motto?: string | null;
          description?: string | null;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "families_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["user_id"];
          },
        ];
      };
      wands: {
        Row: {
          wand_id: string;
          author_id: string;
          wood: string;
          core: string;
          length: number | null;
          flexibility: string | null;
          description: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          wand_id?: string;
          author_id: string;
          wood: string;
          core: string;
          length?: number | null;
          flexibility?: string | null;
          description?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          wand_id?: string;
          author_id?: string;
          wood?: string;
          core?: string;
          length?: number | null;
          flexibility?: string | null;
          description?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "wands_author_id_fkey";
            columns: ["author_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["user_id"];
          },
        ];
      };
      characters: {
        Row: {
          character_id: string;
          author_id: string;
          full_name: string;
          first_name: string | null;
          last_name: string | null;
          display_name: string;
          family_id: string | null;
          house_of_origin: string | null;
          alias: string | null;
          year_of_enrolment: number;
          date_of_birth: string | null;
          pedigree: PedigreeType;
          house: HouseType;
          gender: string | null;
          wand_id: string | null;
          fav_sub: string | null;
          worst_sub: string | null;
          notes: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          character_id?: string;
          author_id: string;
          full_name: string;
          first_name?: string | null;
          last_name?: string | null;
          display_name: string;
          family_id?: string | null;
          house_of_origin?: string | null;
          alias?: string | null;
          year_of_enrolment: number;
          date_of_birth?: string | null;
          pedigree?: PedigreeType;
          house?: HouseType;
          gender?: string | null;
          wand_id?: string | null;
          fav_sub?: string | null;
          worst_sub?: string | null;
          notes?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          character_id?: string;
          author_id?: string;
          full_name?: string;
          first_name?: string | null;
          last_name?: string | null;
          display_name?: string;
          family_id?: string | null;
          house_of_origin?: string | null;
          alias?: string | null;
          year_of_enrolment?: number;
          date_of_birth?: string | null;
          pedigree?: PedigreeType;
          house?: HouseType;
          gender?: string | null;
          wand_id?: string | null;
          fav_sub?: string | null;
          worst_sub?: string | null;
          notes?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "characters_author_id_fkey";
            columns: ["author_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["user_id"];
          },
          {
            foreignKeyName: "characters_wand_id_fkey";
            columns: ["wand_id"];
            isOneToOne: false;
            referencedRelation: "wands";
            referencedColumns: ["wand_id"];
          },
          {
            foreignKeyName: "characters_family_id_fkey";
            columns: ["family_id"];
            isOneToOne: false;
            referencedRelation: "families";
            referencedColumns: ["family_id"];
          },
        ];
      };
    };
    Views: Record<string, never>;
    Functions: {
      current_user_role: {
        Args: Record<PropertyKey, never>;
        Returns: UserRole;
      };
      is_admin: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
      can_create_content: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
      is_approved_user: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
    };
    Enums: {
      user_role: UserRole;
      pedigree_type: PedigreeType;
      house_type: HouseType;
    };
    CompositeTypes: Record<string, never>;
  };
}

export type UserRow = Database["public"]["Tables"]["users"]["Row"];
export type FamilyRow = Database["public"]["Tables"]["families"]["Row"];
export type WandRow = Database["public"]["Tables"]["wands"]["Row"];
export type CharacterRow = Database["public"]["Tables"]["characters"]["Row"];

export interface CharacterWithRelations extends CharacterRow {
  author: Pick<UserRow, "user_id" | "display_name" | "role"> | null;
  wand: WandRow | null;
  family: FamilyRow | null;
}
