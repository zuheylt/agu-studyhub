/**
 * Read-only access to the course content for the public website.
 *
 * The content lives in Supabase (supabase/migrations/). Everything is read as
 * an anonymous visitor, so row-level security applies: hidden materials and
 * syllabus-only courses return no materials, and AGU-only materials come
 * without their link (students open them through /materials/[id], which
 * checks their sign-in). The result is cached for all visitors and refreshed
 * immediately when someone saves a change in /admin (updateTag("content")),
 * or at the latest after an hour for changes made directly in Supabase.
 *
 * Server-side only: never pass whole courses to client components.
 */
import { cacheLife, cacheTag } from "next/cache";
import { fromDbEnum } from "./db-enums";
import { publicFileUrl } from "./supabase/env";
import { createPublicClient } from "./supabase/server";
import type { Course, CourseSummary, Department, Material, Week } from "./types";

export const CONTENT_TAG = "content";

interface Content {
  departments: Department[];
  courses: Course[];
}

async function loadContent(): Promise<Content> {
  "use cache";
  cacheTag(CONTENT_TAG);
  // updateTag(CONTENT_TAG) in /admin refreshes this at once. "minutes" (rebuild
  // in the background after 1 minute) is the safety net for a race in Next.js:
  // a page rebuild that read the data just before a change, but is saved just
  // after it, counts as fresh. With "hours" that old page stayed up to an hour;
  // now about a minute. See dev-notes, Week 4 #17.
  cacheLife("minutes");

  const db = createPublicClient();
  const [departments, courses, materials] = await Promise.all([
    db.from("department").select("slug, name, aliases").order("name"),
    db
      .from("course")
      .select(
        "code, slug, title, instructor, description, has_lab, sharing_mode, department(slug), week(id, week_number, topic, subtopics, learning_objectives)",
      )
      .eq("published", true),
    db
      .from("public_material")
      .select("id, week_id, title, type, section, url, storage_path, source, licence_note, visibility, position, available")
      .order("position")
      .order("id"),
  ]);
  for (const result of [departments, courses, materials]) {
    if (result.error) throw new Error(`Supabase: ${result.error.message}`);
  }

  const byWeek = new Map<number, Material[]>();
  for (const m of materials.data!) {
    const material: Material = {
      id: String(m.id),
      title: m.title,
      type: fromDbEnum(m.type),
      section: m.section,
      url: m.url ?? (m.storage_path ? publicFileUrl(m.storage_path) : undefined),
      source: m.source,
      license: m.licence_note,
      visibility: fromDbEnum(m.visibility),
      available: m.available,
    };
    if (!material.url) delete material.url;
    byWeek.set(m.week_id, [...(byWeek.get(m.week_id) ?? []), material]);
  }

  return {
    departments: departments.data!.map((d) => ({ id: d.slug, name: d.name, aliases: d.aliases })),
    courses: courses
      .data!.map((c): Course => {
        const department = c.department as unknown as { slug: string } | null;
        const weeks: Week[] = (c.week ?? [])
          .map((w) => ({
            number: w.week_number,
            topic: w.topic,
            subtopics: w.subtopics,
            objectives: w.learning_objectives,
            materials: byWeek.get(w.id) ?? [],
          }))
          .sort((a, b) => a.number - b.number);
        return {
          code: c.code,
          slug: c.slug,
          title: c.title,
          departmentId: department?.slug ?? "",
          instructor: c.instructor,
          description: c.description,
          sharingMode: fromDbEnum(c.sharing_mode),
          hasLab: c.has_lab,
          weeks,
        };
      })
      .sort((a, b) => a.code.localeCompare(b.code, "en")),
  };
}

export async function getDepartments(): Promise<Department[]> {
  return (await loadContent()).departments;
}

export async function getDepartment(id: string): Promise<Department | undefined> {
  return (await loadContent()).departments.find((d) => d.id === id);
}

export async function getCourses(): Promise<Course[]> {
  return (await loadContent()).courses;
}

export async function getCourse(slug: string): Promise<Course | undefined> {
  return (await loadContent()).courses.find((c) => c.slug === slug);
}

/** Safe-to-serialise summaries for client components (no materials, no URLs). */
export async function getCourseSummaries(): Promise<CourseSummary[]> {
  const { courses, departments } = await loadContent();
  return courses.map((c) => ({
    code: c.code,
    slug: c.slug,
    title: c.title,
    departmentId: c.departmentId,
    departmentName: departments.find((d) => d.id === c.departmentId)?.name ?? c.departmentId,
    instructor: c.instructor,
    sharingMode: c.sharingMode,
    weekCount: c.weeks.length,
  }));
}
