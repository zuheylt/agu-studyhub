"use server";

import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { FormState } from "@/app/admin/actions";
import { requireAdminAction } from "@/lib/admin/auth";
import { insertImportedCourse } from "@/lib/admin/import-course";
import { currentBucket, removeFile } from "@/lib/admin/storage";
import { CONTENT_TAG } from "@/lib/data";
import { findSheets, importSyllabus, normaliseCode, slugify } from "@/lib/import/syllabus";
import { MAX_IMPORT_BYTES, readUploadedSheets } from "@/lib/import/workbook";
import type { SharingMode } from "@/lib/types";

async function adminOrError() {
  try {
    return { session: await requireAdminAction() };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

const COURSE_CODE = /^[A-Z]{2,5} \d{3}[A-Z]?$/;

/** "phys101" → "PHYS 101", or an error message. */
function parseCode(value: FormDataEntryValue | null): { code: string; slug: string } | { error: string } {
  const code = normaliseCode(String(value ?? ""));
  if (!COURSE_CODE.test(code)) return { error: "Enter a course code like PHYS 101 (letters, a space, three digits)." };
  return { code, slug: slugify(code) };
}

// ---------------------------------------------------------------------------
// New course (by hand)

const NewCourseInput = z.object({
  department_id: z.coerce.number({ error: "Choose a department." }).int().positive("Choose a department."),
  title: z.string().trim().min(1, "The course title is required.").max(200, "The title is too long."),
  instructor: z.string().trim(),
  description: z.string().trim().max(3000, "The description is too long (3000 characters at most)."),
  has_lab: z.boolean(),
  sharing_mode: z.enum(["full", "agu_only", "syllabus_only"], { error: "Choose a sharing mode." }),
});

export async function createCourse(_prev: FormState, formData: FormData): Promise<FormState> {
  const { session, error } = await adminOrError();
  if (!session) return { error };
  const code = parseCode(formData.get("code"));
  if ("error" in code) return code;
  const parsed = NewCourseInput.safeParse({
    department_id: formData.get("department_id"),
    title: formData.get("title"),
    instructor: formData.get("instructor") ?? "",
    description: formData.get("description") ?? "",
    has_lab: formData.get("has_lab") === "on",
    sharing_mode: formData.get("sharing_mode"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };

  const { error: dbError } = await session.db
    .from("course")
    .insert({ ...parsed.data, code: code.code, slug: code.slug, published: false });
  if (dbError) {
    return {
      error: dbError.code === "23505" ? `A course with the code ${code.code} already exists.` : `Could not add: ${dbError.message}`,
    };
  }
  updateTag(CONTENT_TAG);
  redirect(`/admin/courses/${code.slug}?created=1`);
}

// ---------------------------------------------------------------------------
// Delete a course

export async function deleteCourse(courseId: number, _prev: FormState, formData: FormData): Promise<FormState> {
  const { session, error } = await adminOrError();
  if (!session) return { error };
  const { db } = session;
  const { data: course } = await db
    .from("course")
    .select("code, week(material(storage_path, visibility, deleted_at))")
    .eq("id", courseId)
    .single();
  if (!course) return { error: "This course does not exist any more." };
  if (normaliseCode(String(formData.get("confirm") ?? "")) !== course.code) {
    return { error: `Type ${course.code} exactly to confirm.` };
  }

  const { error: dbError } = await db.from("course").delete().eq("id", courseId);
  if (dbError) return { error: `Could not delete: ${dbError.message}` };
  for (const m of course.week.flatMap((w) => w.material)) {
    if (m.storage_path) await removeFile(db, m.storage_path, currentBucket(m));
  }
  updateTag(CONTENT_TAG);
  redirect(`/admin?deleted=${encodeURIComponent(course.code)}`);
}

// ---------------------------------------------------------------------------
// Material order

export async function moveMaterial(materialId: number, direction: "up" | "down") {
  const { db } = await requireAdminAction();
  const { data: material } = await db
    .from("material")
    .select("id, week_id, section, week(week_number, course(slug))")
    .eq("id", materialId)
    .single();
  if (!material) redirect("/admin");
  const week = material.week as unknown as { week_number: number; course: { slug: string } };

  // Order is kept per section of a week, as the website shows them.
  const { data: siblings, error } = await db
    .from("material")
    .select("id, position")
    .eq("week_id", material.week_id)
    .eq("section", material.section)
    .is("deleted_at", null)
    .order("position")
    .order("id");
  if (error) throw new Error(error.message);
  const order = siblings.map((s) => s.id);
  const from = order.indexOf(materialId);
  const to = direction === "up" ? from - 1 : from + 1;
  if (from >= 0 && to >= 0 && to < order.length) {
    [order[from], order[to]] = [order[to], order[from]];
    // Renumber 0, 1, 2… so equal positions (older rows) cannot keep two items stuck.
    for (const [position, id] of order.entries()) {
      if (siblings.find((s) => s.id === id)!.position !== position) {
        const { error: updateError } = await db.from("material").update({ position }).eq("id", id);
        if (updateError) throw new Error(`Could not reorder: ${updateError.message}`);
      }
    }
    updateTag(CONTENT_TAG);
  }
  redirect(`/admin/courses/${week.course.slug}?week=${week.week_number}&moved=${materialId}#material-${materialId}`);
}

// ---------------------------------------------------------------------------
// Departments

function aliasList(value: FormDataEntryValue | null): string[] {
  return [
    ...new Set(
      String(value ?? "")
        .split(/[,;\n]/)
        .map((s) => s.trim())
        .filter(Boolean),
    ),
  ];
}

export async function createDepartment(_prev: FormState, formData: FormData): Promise<FormState> {
  const { session, error } = await adminOrError();
  if (!session) return { error };
  const name = String(formData.get("name") ?? "").trim();
  const slug = slugify(name);
  if (!name || !slug) return { error: "Enter the department name." };
  const { error: dbError } = await session.db
    .from("department")
    .insert({ name, slug, aliases: aliasList(formData.get("aliases")) });
  if (dbError) {
    return { error: dbError.code === "23505" ? `A department called ${name} already exists.` : `Could not add: ${dbError.message}` };
  }
  updateTag(CONTENT_TAG);
  redirect("/admin/departments?added=1");
}

export async function updateDepartment(departmentId: number, _prev: FormState, formData: FormData): Promise<FormState> {
  const { session, error } = await adminOrError();
  if (!session) return { error };
  const name = String(formData.get("name") ?? "").trim();
  if (!name) return { error: "The name is required." };
  const { error: dbError } = await session.db
    .from("department")
    .update({ name, aliases: aliasList(formData.get("aliases")) })
    .eq("id", departmentId);
  if (dbError) {
    return { error: dbError.code === "23505" ? `Another department is already called ${name}.` : `Could not save: ${dbError.message}` };
  }
  updateTag(CONTENT_TAG);
  return { ok: "Saved." };
}

export async function deleteDepartment(departmentId: number) {
  const { db } = await requireAdminAction();
  const { error } = await db.from("department").delete().eq("id", departmentId);
  // 23503: courses still belong to it (on delete restrict); the button is hidden then.
  if (error) throw new Error(error.code === "23503" ? "Move or delete its courses first." : error.message);
  updateTag(CONTENT_TAG);
  redirect("/admin/departments");
}

// ---------------------------------------------------------------------------
// Import from the team spreadsheet

export type ImportPreviewCourse = {
  code: string;
  title: string;
  department: string;
  sharingMode: SharingMode;
  hasLab: boolean;
  weeks: number;
  materials: { public: number; aguOnly: number; hidden: number };
  /** Slug of the course with this code that is already on the site. */
  existing: string | null;
  errors: string[];
  warnings: string[];
};

export type ImportPreview = {
  error?: string;
  sheets?: string[];
  general?: { errors: string[]; warnings: string[] };
  placeholders?: number;
  courses?: ImportPreviewCourse[];
};

export type ImportOutcome = {
  error?: string;
  created?: { code: string; slug: string; title: string }[];
  failed?: { code: string; error: string }[];
};

type ReadImport =
  | { error: string }
  | {
      session: Awaited<ReturnType<typeof requireAdminAction>>;
      found: ReturnType<typeof findSheets>;
      result: ReturnType<typeof importSyllabus>;
      departments: { id: number; slug: string; name: string; aliases: string[] }[];
      existing: Map<string, string>;
    };

async function readImport(formData: FormData): Promise<ReadImport> {
  const { session, error } = await adminOrError();
  if (!session) return { error: error ?? "Not signed in." };
  const files = formData.getAll("files").filter((f): f is File => f instanceof File && f.size > 0);
  if (files.length === 0) return { error: "Choose the spreadsheet (.xlsx) or its CSV files." };
  if (files.reduce((n, f) => n + f.size, 0) > MAX_IMPORT_BYTES) {
    return { error: "The files are too large (900 KB at most). Remove pictures from the workbook, or upload CSV files." };
  }

  let sheets;
  try {
    sheets = await readUploadedSheets(
      await Promise.all(files.map(async (f) => ({ name: f.name, bytes: new Uint8Array(await f.arrayBuffer()) }))),
    );
  } catch (e) {
    return { error: (e as Error).message };
  }
  const found = findSheets(sheets);
  if (!found.courses || !found.weekly) {
    return {
      error: `Could not find the ${!found.courses ? "Course Overview" : "Weekly Syllabus"} sheet. It needs a header row with ${
        !found.courses ? "Course Name, Course Code and Department" : "Course, Week and Main Topic"
      }. ${files.some((f) => f.name.toLowerCase().endsWith(".csv")) ? "With CSV files, upload the Course Overview and Weekly Syllabus files together." : ""}`.trim(),
    };
  }

  const [departments, existing] = await Promise.all([
    session.db.from("department").select("id, slug, name, aliases"),
    session.db.from("course").select("code, slug"),
  ]);
  if (departments.error || existing.error) return { error: (departments.error ?? existing.error)!.message };

  let result;
  try {
    result = importSyllabus({
      courses: found.courses,
      weekly: found.weekly,
      resources: found.resources,
      departments: departments.data.map((d) => ({ id: d.slug, name: d.name, aliases: d.aliases })),
      departmentSource: "the department list (Admin → Departments)",
    });
  } catch (e) {
    return { error: (e as Error).message };
  }
  return {
    session,
    found,
    result,
    departments: departments.data,
    existing: new Map(existing.data.map((c) => [c.code, c.slug])),
  };
}

/** Step 1: read the file and show what would be created. Writes nothing. */
export async function previewImport(formData: FormData): Promise<ImportPreview> {
  const read = await readImport(formData);
  if (!("result" in read)) return { error: read.error };
  const { found, result, departments, existing } = read;
  return {
    sheets: [found.courses, found.weekly, found.resources].filter((s) => s !== undefined).map((s) => s.name),
    general: { errors: result.general.errors, warnings: result.general.warnings },
    placeholders: result.placeholders,
    courses: result.courses.map(({ code, course, problems }) => {
      const materials = course.weeks.flatMap((w) => w.materials);
      return {
        code,
        title: course.title,
        department: departments.find((d) => d.slug === course.departmentId)?.name ?? "",
        sharingMode: course.sharingMode,
        hasLab: course.hasLab,
        weeks: course.weeks.length,
        materials: {
          public: materials.filter((m) => m.visibility === "public").length,
          aguOnly: materials.filter((m) => m.visibility === "agu-only").length,
          hidden: materials.filter((m) => m.visibility === "hidden").length,
        },
        existing: existing.get(code) ?? null,
        errors: problems.errors,
        warnings: problems.warnings,
      };
    }),
  };
}

/**
 * Step 2: create the chosen courses. The file is read and checked again here
 * (nothing from the preview is trusted), and courses with errors or that are
 * already on the site are never created.
 */
export async function runImport(formData: FormData): Promise<ImportOutcome> {
  const read = await readImport(formData);
  if (!("result" in read)) return { error: read.error };
  const { session, result, departments, existing } = read;
  const chosen = new Set(formData.getAll("codes").map((c) => normaliseCode(String(c))));
  const published = formData.get("published") === "on";

  const created: NonNullable<ImportOutcome["created"]> = [];
  const failed: NonNullable<ImportOutcome["failed"]> = [];
  for (const { code, course, problems } of result.courses) {
    if (!chosen.has(code)) continue;
    if (problems.errors.length) {
      failed.push({ code, error: "The spreadsheet has errors for this course." });
      continue;
    }
    if (existing.has(code)) {
      failed.push({ code, error: "Already on the site." });
      continue;
    }
    const department = departments.find((d) => d.slug === course.departmentId);
    if (!department) {
      failed.push({ code, error: "Unknown department." });
      continue;
    }
    const outcome = await insertImportedCourse(session.db, course, department.id, published);
    if ("error" in outcome) failed.push({ code, error: outcome.error });
    else created.push({ code, slug: course.slug, title: course.title });
  }
  if (created.length) updateTag(CONTENT_TAG);
  return { created, failed };
}
