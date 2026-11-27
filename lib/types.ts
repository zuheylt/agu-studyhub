/**
 * Content model for AGU StudyHub (docs/requirements.md, section D).
 *
 * In this version the content lives in JSON files under /data. The same four
 * levels map one-to-one onto the Supabase tables in supabase/schema.sql
 * (department → course → week → material); see docs/architecture.md.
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
  | "simulation";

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
  /** Stable id, e.g. "phys-101-w3-vector-addition". */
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
}

export interface Week {
  /** 1–16. Most courses have 14 weeks; schema.sql allows up to 16. */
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
