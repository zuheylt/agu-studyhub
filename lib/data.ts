/**
 * Read-only access to the course content in /data.
 *
 * This is the only module that touches the JSON files, so swapping it for
 * Supabase queries later does not change any page or component
 * (see docs/architecture.md). Server-side only: material URLs of AGU-only
 * items must never be passed to client components.
 */
import departmentsJson from "@/data/departments.json";
import coursesJson from "@/data/courses";
import { CourseSchema, DepartmentsSchema, formatIssues } from "./schema";
import type { Course, CourseSummary, Department } from "./types";

function load(): { departments: Department[]; courses: Course[] } {
  const departments = DepartmentsSchema.parse(departmentsJson);
  const departmentIds = new Set(departments.map((d) => d.id));

  const courses = coursesJson.map((raw, i) => {
    const result = CourseSchema.safeParse(raw);
    const label = (raw as { slug?: string })?.slug ?? `entry ${i}`;
    if (!result.success) {
      throw new Error(
        `data/courses/${label}.json is invalid:\n  ${formatIssues(result.error).join("\n  ")}`,
      );
    }
    if (!departmentIds.has(result.data.departmentId)) {
      throw new Error(
        `data/courses/${label}.json: departmentId "${result.data.departmentId}" is not in data/departments.json`,
      );
    }
    return result.data;
  });

  const slugs = new Set<string>();
  for (const c of courses) {
    if (slugs.has(c.slug)) throw new Error(`two courses use the slug "${c.slug}"`);
    slugs.add(c.slug);
  }
  courses.sort((a, b) => a.code.localeCompare(b.code, "en"));
  return { departments, courses };
}

const { departments, courses } = load();

export function getDepartments(): Department[] {
  return departments;
}

export function getDepartment(id: string): Department | undefined {
  return departments.find((d) => d.id === id);
}

export function getCourses(): Course[] {
  return courses;
}

export function getCourse(slug: string): Course | undefined {
  return courses.find((c) => c.slug === slug);
}

/** Safe-to-serialise summaries for client components (no materials, no URLs). */
export function getCourseSummaries(): CourseSummary[] {
  return courses.map((c) => ({
    code: c.code,
    slug: c.slug,
    title: c.title,
    departmentId: c.departmentId,
    departmentName: getDepartment(c.departmentId)?.name ?? c.departmentId,
    instructor: c.instructor,
    sharingMode: c.sharingMode,
    weekCount: c.weeks.length,
  }));
}
