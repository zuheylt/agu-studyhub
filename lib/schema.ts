import { z } from "zod";
import type { Course, Department, Material, Week } from "./types";

/**
 * Runtime validation for the JSON content files. Used by the import script
 * (before writing) and by lib/data.ts (when loading), so a hand-edited file
 * with a typo fails the build instead of rendering a broken page.
 */

const nonEmpty = z.string().trim().min(1, "must not be empty");

export const MaterialSchema = z.object({
  id: z
    .string()
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "must be lowercase letters, digits and hyphens"),
  title: nonEmpty,
  type: z.enum(["slides", "video", "syllabus", "reading", "lab-explanation", "oer", "simulation"]),
  section: z.enum(["instructor", "lab", "oer"]),
  url: z.url({ protocol: /^https?$/ }).optional(),
  source: nonEmpty,
  license: nonEmpty,
  visibility: z.enum(["public", "agu-only", "hidden"]),
}) satisfies z.ZodType<Material>;

export const WeekSchema = z.object({
  number: z.int().min(1).max(16),
  topic: nonEmpty,
  subtopics: z.array(nonEmpty),
  objectives: z.array(nonEmpty),
  materials: z.array(MaterialSchema),
}) satisfies z.ZodType<Week>;

export const CourseSchema = z
  .object({
    code: z.string().regex(/^[A-Z]{2,5} \d{3}[A-Z]?$/, 'must look like "PHYS 101"'),
    slug: z.string().regex(/^[a-z]{2,5}-\d{3}[a-z]?$/, 'must look like "phys-101"'),
    title: nonEmpty,
    departmentId: nonEmpty,
    instructor: z.string().trim(),
    description: z.string().trim(),
    sharingMode: z.enum(["full", "agu-only", "syllabus-only"]),
    hasLab: z.boolean(),
    weeks: z.array(WeekSchema),
  })
  .superRefine((course, ctx) => {
    const seenWeeks = new Set<number>();
    const seenIds = new Set<string>();
    course.weeks.forEach((week, i) => {
      if (seenWeeks.has(week.number)) {
        ctx.addIssue({
          code: "custom",
          path: ["weeks", i, "number"],
          message: `week ${week.number} appears twice`,
        });
      }
      seenWeeks.add(week.number);
      week.materials.forEach((m, j) => {
        if (seenIds.has(m.id)) {
          ctx.addIssue({
            code: "custom",
            path: ["weeks", i, "materials", j, "id"],
            message: `material id "${m.id}" is used twice`,
          });
        }
        seenIds.add(m.id);
        if (m.section === "lab" && !course.hasLab) {
          ctx.addIssue({
            code: "custom",
            path: ["weeks", i, "materials", j, "section"],
            message: "lab material in a course with hasLab: false",
          });
        }
      });
    });
  }) satisfies z.ZodType<Course>;

export const DepartmentSchema = z.object({
  id: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
  name: nonEmpty,
  aliases: z.array(nonEmpty).optional(),
}) satisfies z.ZodType<Department>;

export const DepartmentsSchema = z.array(DepartmentSchema);

/** Turns zod issues into one readable line each: "weeks.3.topic: must not be empty". */
export function formatIssues(error: z.ZodError): string[] {
  return error.issues.map((issue) => {
    const path = issue.path.length ? issue.path.join(".") : "(root)";
    return `${path}: ${issue.message}`;
  });
}
