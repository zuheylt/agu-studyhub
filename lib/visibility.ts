import type { Course, Material, MaterialSection } from "./types";

/**
 * Who sees what (FR-5, FR-6, FR-9). Mirrors the row-level security policy
 * "read visible materials" in supabase/migrations/, so the rules stay the
 * same when the data moves to Supabase:
 *
 * - syllabus-only course → no materials at all, only description and topics;
 * - hidden material      → never rendered;
 * - agu-only material    → locked card for anonymous visitors (no link);
 * - public material      → shown, also inside an agu-only course (e.g. a
 *   public YouTube video the Microbiology instructor recommends).
 */
export function visibleMaterials(
  course: Course,
  materials: Material[],
  section: MaterialSection,
): Material[] {
  if (course.sharingMode === "syllabus-only") return [];
  if (section === "lab" && !course.hasLab) return [];
  return materials.filter((m) => m.section === section && m.visibility !== "hidden");
}

/**
 * True when the visitor must sign in with an @agu.edu.tr account to open it.
 * Pages are cached for everyone, so these are always shown locked; the Open
 * button checks the sign-in (app/materials/[id]/route.ts).
 */
export function isLocked(material: Material): boolean {
  return material.visibility === "agu-only";
}
