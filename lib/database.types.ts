/**
 * TypeScript description of supabase/migrations/, used by the Supabase client
 * so queries are type-checked. Keep in sync with the migrations by hand (or
 * regenerate with `supabase gen types typescript` once the CLI is set up).
 */
export type SharingModeDb = "full" | "agu_only" | "syllabus_only";
export type VisibilityDb = "public" | "agu_only" | "hidden";
export type SectionDb = "instructor" | "lab" | "oer";
export type MaterialTypeDb =
  | "slides"
  | "video"
  | "syllabus"
  | "reading"
  | "lab_explanation"
  | "oer"
  | "simulation"
  | "other";

type Row<T> = { Row: T; Insert: Partial<T>; Update: Partial<T> };

export type DepartmentRow = { id: number; slug: string; name: string; aliases: string[] };
export type CourseRow = {
  id: number;
  department_id: number;
  code: string;
  slug: string;
  title: string;
  instructor: string;
  description: string;
  has_lab: boolean;
  sharing_mode: SharingModeDb;
  published: boolean;
  created_at: string;
  updated_at: string;
};
export type WeekRow = {
  id: number;
  course_id: number;
  week_number: number;
  topic: string;
  subtopics: string[];
  learning_objectives: string[];
};
export type MaterialRow = {
  id: number;
  week_id: number;
  title: string;
  type: MaterialTypeDb;
  section: SectionDb;
  url: string | null;
  storage_path: string | null;
  source: string;
  licence_note: string;
  visibility: VisibilityDb;
  position: number;
  created_at: string;
  updated_at: string;
  /** Set when the material is in "Recently deleted" (not on the website). */
  deleted_at: string | null;
};
export type ChangeLogRow = {
  id: number;
  at: string;
  user_email: string | null;
  action: string;
  entity: string;
  entity_id: number;
  label: string;
  before: unknown;
  after: unknown;
};

export type Database = {
  public: {
    Tables: {
      department: Row<DepartmentRow> & { Relationships: [] };
      course: Row<CourseRow> & {
        Relationships: [
          {
            foreignKeyName: "course_department_id_fkey";
            columns: ["department_id"];
            isOneToOne: false;
            referencedRelation: "department";
            referencedColumns: ["id"];
          },
        ];
      };
      week: Row<WeekRow> & {
        Relationships: [
          {
            foreignKeyName: "week_course_id_fkey";
            columns: ["course_id"];
            isOneToOne: false;
            referencedRelation: "course";
            referencedColumns: ["id"];
          },
        ];
      };
      material: Row<MaterialRow> & {
        Relationships: [
          {
            foreignKeyName: "material_week_id_fkey";
            columns: ["week_id"];
            isOneToOne: false;
            referencedRelation: "week";
            referencedColumns: ["id"];
          },
        ];
      };
      admin_user: Row<{ email: string; added_at: string }> & { Relationships: [] };
      change_log: Row<ChangeLogRow> & { Relationships: [] };
    };
    Views: {
      public_material: {
        Row: Omit<MaterialRow, "created_at" | "updated_at" | "deleted_at"> & {
          /** Has a link or file (the link itself is withheld for AGU-only rows). */
          available: boolean;
        };
        Relationships: [];
      };
    };
    Functions: {
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean };
    };
    Enums: {
      sharing_mode: SharingModeDb;
      material_visibility: VisibilityDb;
      material_section: SectionDb;
      material_type: MaterialTypeDb;
    };
    CompositeTypes: Record<string, never>;
  };
};
