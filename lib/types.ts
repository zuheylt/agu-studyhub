/**
 * Content model for AGU StudyHub (docs/requirements.md, section D).
 *
 * The content lives in Supabase (supabase/migrations/); lib/data.ts converts the
 * rows into these types. The importer still writes the same shape as JSON
 * (data/courses/*.json), which scripts/export-seed.ts loads into Supabase.
 *
 * Enum values use hyphens here ("agu-only"); the Postgres enums use
 * underscores ("agu_only"). The mapping is mechanical: replace "-" with "_".
 */

/** How much of a course the instructor allows us to publish (FR-5, FR-6). */
export type SharingMode = "full" | "agu-only" | "syllabus-only";

export type MaterialType =
  | "slides"
  | "video"
  | "syllabus"
  | "reading"
  | "lab-explanation"
  | "oer"
  | "simulation"
  | "other";

/** The three sections of a week (FR-3). */
export type MaterialSection = "instructor" | "lab" | "oer";

/** Who may see a material (FR-5, FR-9). */
export type Visibility = "public" | "agu-only" | "hidden";

export interface Department {
  /** URL-safe id, e.g. "common-core". Maps to department.slug in Supabase. */
  id: string;
  name: string;
  /** Other spellings used in the spreadsheet (e.g. "MBG"), used by the importer. */
  aliases?: string[];
}

export interface Material {
  /** Database id as text (JSON files: e.g. "phys-101-w3-vector-addition"). */
  id: string;
  title: string;
  type: MaterialType;
  section: MaterialSection;
  /** Original location (FR-7). Missing means "coming soon" (e.g. a video not yet published). */
  url?: string;
  /** Who made or provided it (FR-4). */
  source: string;
  /** Licence or instructor permission note (FR-4). */
  license: string;
  visibility: Visibility;
  /**
   * AGU-only materials come without url. This says whether there is a link or
   * file behind the lock (false: "coming soon").
   */
  available?: boolean;
}

export interface Week {
  /** 1–16. Most courses have 14 weeks; the database allows up to 16. */
  number: number;
  topic: string;
  subtopics: string[];
  /**
   * Learning objectives (FR-2). The current spreadsheet only lists the
   * course learning-outcome codes covered that week (e.g. "LO1").
   */
  objectives: string[];
  materials: Material[];
}

export interface Course {
  /** Display code, e.g. "PHYS 101". */
  code: string;
  /** URL slug, e.g. "phys-101". */
  slug: string;
  title: string;
  departmentId: string;
  instructor: string;
  /** Empty until the official course description is added. */
  description: string;
  sharingMode: SharingMode;
  /** FR-3: the Lab Content section is only shown when true. */
  hasLab: boolean;
  weeks: Week[];
}

/** The fields the client-side search needs; never includes material URLs. */
export interface CourseSummary {
  code: string;
  slug: string;
  title: string;
  departmentId: string;
  departmentName: string;
  instructor: string;
  sharingMode: SharingMode;
  weekCount: number;
}
