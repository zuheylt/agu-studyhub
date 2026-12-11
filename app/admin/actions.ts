"use server";

import { updateTag } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdminAction } from "@/lib/admin/auth";
import { bucketFor, currentBucket, moveFile, removeFile } from "@/lib/admin/storage";
import { PRIVATE_BUCKET } from "@/lib/supabase/env";
import { CONTENT_TAG } from "@/lib/data";
import { normaliseCode, slugify } from "@/lib/import/syllabus";
import type { VisibilityDb } from "@/lib/database.types";
import { createUserClient } from "@/lib/supabase/server";

/** What a form shows after a server action: an error, or a short confirmation. */
export type FormState = { error?: string; ok?: string } | null;

export type LoginState = { step: "email" | "code"; email: string; error?: string };

// ---------------------------------------------------------------------------
// Sign-in with a one-time code sent by email (Supabase Auth)

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!z.email().safeParse(email).success) {
    return { step: "email", email, error: "Enter a valid email address." };
  }
  const db = await createUserClient();

  if (formData.get("step") === "email") {
    const h = await headers();
    const origin = h.get("origin") ?? `https://${h.get("host")}`;
    const { error } = await db.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: `${origin}/auth/callback` },
    });
    if (error) {
      return {
        step: "email",
        email,
        error:
          error.status === 429
            ? "Too many sign-in emails were sent. Wait a few minutes and try again."
            : `Could not send the email: ${error.message}`,
      };
    }
    return { step: "code", email };
  }

  const token = String(formData.get("code") ?? "").replace(/\s/g, "");
  if (!/^\d{6,10}$/.test(token)) {
    return { step: "code", email, error: "Enter the code from the email (only digits)." };
  }
  const { error } = await db.auth.verifyOtp({ email, token, type: "email" });
  if (error) {
    return { step: "code", email, error: "That code is wrong or has expired. Each code works once (also not after the link in the same email was used). Reload this page to request a new one." };
  }
  redirect("/admin");
}

/**
 * The button on /auth/callback (the page the email link opens). The one-time
 * token is only used here, never when the page is merely opened, so mail
 * scanners that open links cannot use it up. See app/auth/callback/page.tsx.
 */
export async function confirmSignIn(formData: FormData) {
  const tokenHash = String(formData.get("token_hash") ?? "");
  const type = String(formData.get("type") ?? "");
  const code = String(formData.get("code") ?? "");
  const db = await createUserClient();

  let ok = false;
  if (tokenHash && (type === "email" || type === "magiclink" || type === "signup")) {
    ok = !(await db.auth.verifyOtp({ token_hash: tokenHash, type })).error;
  } else if (code) {
    // Supabase's default email: a PKCE code, only valid in the browser that asked for it.
    ok = !(await db.auth.exchangeCodeForSession(code)).error;
  }
  redirect(ok ? "/admin" : "/admin/login?error=link");
}

export async function signOut() {
  const db = await createUserClient();
  await db.auth.signOut();
  redirect("/admin/login");
}

// ---------------------------------------------------------------------------
// Helpers

const blankToUndefined = (v: unknown) => (v === "" || v === null ? undefined : v);

function lines(value: FormDataEntryValue | null): string[] {
  return String(value ?? "")
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function codes(value: FormDataEntryValue | null): string[] {
  return String(value ?? "")
    .split(/[,;\n]/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function firstIssue(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Some fields are not filled in correctly.";
}

async function adminOrError() {
  try {
    return { session: await requireAdminAction() };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

// ---------------------------------------------------------------------------
// Courses

const CourseInput = z.object({
  title: z.string().trim().min(1, "The course title is required."),
  instructor: z.string().trim(),
  description: z.string().trim().max(3000, "The description is too long (3000 characters at most)."),
  has_lab: z.boolean(),
  sharing_mode: z.enum(["full", "agu_only", "syllabus_only"]),
});

export async function updateCourse(
  courseId: number,
  currentSlug: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const { session, error } = await adminOrError();
  if (!session) return { error };
  // The code decides the web address: "MATH 152" → /courses/math-152.
  const code = normaliseCode(String(formData.get("code") ?? ""));
  if (!/^[A-Z]{2,5} \d{3}[A-Z]?$/.test(code)) {
    return { error: "Enter a course code like PHYS 101 (letters, a space, three digits)." };
  }
  const slug = slugify(code);
  const departmentId = Number(formData.get("department_id"));
  if (!Number.isInteger(departmentId) || departmentId <= 0) return { error: "Choose a department." };
  const parsed = CourseInput.safeParse({
    title: formData.get("title"),
    instructor: formData.get("instructor") ?? "",
    description: formData.get("description") ?? "",
    has_lab: formData.get("has_lab") === "on",
    sharing_mode: formData.get("sharing_mode"),
  });
  if (!parsed.success) return { error: firstIssue(parsed.error) };

  const { error: dbError } = await session.db
    .from("course")
    .update({ ...parsed.data, code, slug, department_id: departmentId })
    .eq("id", courseId);
  if (dbError) {
    return {
      error: dbError.code === "23505" ? `Another course already has the code ${code}.` : `Could not save: ${dbError.message}`,
    };
  }
  updateTag(CONTENT_TAG);
  if (slug !== currentSlug) redirect(`/admin/courses/${slug}?renamed=1`);
  return { ok: "Course saved." };
}

/** The "Publish course" / "Take off the website" button at the top of a course. */
export async function setPublished(courseId: number, slug: string, published: boolean) {
  const { db } = await requireAdminAction();
  const { error } = await db.from("course").update({ published }).eq("id", courseId);
  if (error) throw new Error(`Could not change it: ${error.message}`);
  updateTag(CONTENT_TAG);
  redirect(`/admin/courses/${slug}?${published ? "published" : "unpublished"}=1`);
}

// ---------------------------------------------------------------------------
// Weeks

const WeekInput = z.object({
  week_number: z.coerce.number().int().min(1, "Week must be 1–16.").max(16, "Week must be 1–16."),
  topic: z.string().trim().min(1, "The topic is required."),
});

export async function saveWeek(weekId: number, _prev: FormState, formData: FormData): Promise<FormState> {
  const { session, error } = await adminOrError();
  if (!session) return { error };
  const topic = String(formData.get("topic") ?? "").trim();
  if (!topic) return { error: "The topic is required." };
  const { error: dbError } = await session.db
    .from("week")
    .update({ topic, subtopics: lines(formData.get("subtopics")), learning_objectives: codes(formData.get("objectives")) })
    .eq("id", weekId);
  if (dbError) return { error: `Could not save: ${dbError.message}` };
  updateTag(CONTENT_TAG);
  return { ok: "Week saved." };
}

export async function addWeek(courseId: number, slug: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const { session, error } = await adminOrError();
  if (!session) return { error };
  const parsed = WeekInput.safeParse({ week_number: formData.get("week_number"), topic: formData.get("topic") });
  if (!parsed.success) return { error: firstIssue(parsed.error) };

  const { error: dbError } = await session.db.from("week").insert({ course_id: courseId, ...parsed.data });
  if (dbError) {
    return {
      error: dbError.code === "23505" ? `Week ${parsed.data.week_number} already exists.` : `Could not add: ${dbError.message}`,
    };
  }
  updateTag(CONTENT_TAG);
  redirect(`/admin/courses/${slug}?week=${parsed.data.week_number}#week-${parsed.data.week_number}`);
}

export async function deleteWeek(weekId: number, slug: string) {
  const session = await requireAdminAction();
  const { data: materials } = await session.db
    .from("material")
    .select("storage_path, visibility, deleted_at")
    .eq("week_id", weekId);
  const { error } = await session.db.from("week").delete().eq("id", weekId);
  if (error) throw new Error(`Could not delete the week: ${error.message}`);
  for (const m of materials ?? []) {
    if (m.storage_path) await removeFile(session.db, m.storage_path, currentBucket(m));
  }
  updateTag(CONTENT_TAG);
  redirect(`/admin/courses/${slug}`);
}

// ---------------------------------------------------------------------------
// Materials

const MaterialInput = z.object({
  id: z.preprocess(blankToUndefined, z.coerce.number().int().positive().optional()),
  week_id: z.coerce.number({ error: "Choose a week." }).int().positive("Choose a week."),
  title: z.string().trim().min(1, "The title is required.").max(200, "The title is too long."),
  type: z.enum(["slides", "video", "syllabus", "reading", "lab_explanation", "oer", "simulation", "other"], {
    error: "Choose a type.",
  }),
  section: z.enum(["instructor", "lab", "oer"], { error: "Choose a section." }),
  source: z.string().trim().min(1, "The source is required (who made or provided it)."),
  licence_note: z.string().trim().min(1, "The licence or permission note is required."),
  visibility: z.enum(["public", "agu_only", "hidden"], { error: "Choose who can see it." }),
  location: z.enum(["link", "file", "none"]),
  url: z.string().trim(),
  new_storage_path: z.string().trim(),
});

export async function saveMaterial(_prev: FormState, formData: FormData): Promise<FormState> {
  const { session, error } = await adminOrError();
  if (!session) return { error };
  const { db } = session;

  const parsed = MaterialInput.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const input = parsed.data;

  const { data: week } = await db
    .from("week")
    .select("id, week_number, course_id, course(slug, has_lab)")
    .eq("id", input.week_id)
    .single();
  const course = week?.course as unknown as { slug: string; has_lab: boolean } | null;
  if (!week || !course) return { error: "That week does not exist any more." };
  if (input.section === "lab" && !course.has_lab) {
    return { error: "This course has no lab. Turn on “Has a lab” in the course settings first, or choose another section." };
  }

  let url: string | null = null;
  if (input.location === "link") {
    if (!/^https?:\/\/\S+\.\S+/.test(input.url)) return { error: "Enter a full link starting with https://" };
    try {
      url = new URL(input.url).toString();
    } catch {
      return { error: "That link is not valid." };
    }
  }

  const existing = input.id
    ? (await db.from("material").select("*, week(course_id)").eq("id", input.id).single()).data
    : null;
  if (input.id && !existing) return { error: "This material does not exist any more." };
  if (existing?.deleted_at) return { error: "This material was deleted. Restore it on the course page first." };
  if (existing && (existing.week as unknown as { course_id: number }).course_id !== week.course_id) {
    return { error: "A material can only be moved to another week of the same course." };
  }

  const newPath = input.new_storage_path;
  if (newPath && (!newPath.startsWith(`${course.slug}/`) || newPath.includes(".."))) {
    return { error: "The uploaded file has an unexpected location. Upload it again." };
  }

  // Which file the material ends up with, and which old file to delete afterwards.
  const oldPath = existing?.storage_path ?? null;
  const oldBucket = existing ? bucketFor(existing.visibility) : null;
  const newBucket = bucketFor(input.visibility);
  let storagePath: string | null = null;
  let deleteOld = false;
  let moved = false;
  if (input.location === "file") {
    if (newPath) {
      storagePath = newPath;
      deleteOld = Boolean(oldPath);
    } else if (oldPath) {
      storagePath = oldPath;
      try {
        await moveFile(db, oldPath, oldBucket!, newBucket);
        moved = oldBucket !== newBucket;
      } catch (e) {
        return { error: (e as Error).message };
      }
    } else {
      return { error: "Choose a file to upload." };
    }
  } else {
    deleteOld = Boolean(oldPath);
  }

  const row = {
    week_id: input.week_id,
    title: input.title,
    type: input.type,
    section: input.section,
    source: input.source,
    licence_note: input.licence_note,
    visibility: input.visibility,
    url,
    storage_path: storagePath,
  };

  let savedId = input.id;
  if (existing) {
    const { error: dbError } = await db.from("material").update(row).eq("id", existing.id);
    if (dbError) {
      // Put the file back where the unchanged row expects it.
      if (moved) await moveFile(db, oldPath!, newBucket, oldBucket!).catch(() => {});
      return { error: `Could not save: ${dbError.message}` };
    }
  } else {
    const { data: last } = await db
      .from("material")
      .select("position")
      .eq("week_id", input.week_id)
      .eq("section", input.section)
      .order("position", { ascending: false })
      .limit(1)
      .maybeSingle();
    const { data: inserted, error: dbError } = await db
      .from("material")
      .insert({ ...row, position: (last?.position ?? -1) + 1 })
      .select("id")
      .single();
    if (dbError) return { error: `Could not save: ${dbError.message}` };
    savedId = inserted.id;
  }

  // In its old bucket, unless it was moved above.
  if (deleteOld && oldPath && oldPath !== storagePath) await removeFile(db, oldPath, oldBucket!);

  updateTag(CONTENT_TAG);
  redirect(`/admin/courses/${course.slug}?saved=${savedId}#material-${savedId}`);
}

type MaterialWithCourse = {
  storage_path: string | null;
  visibility: VisibilityDb;
  deleted_at: string | null;
  week: unknown;
};

async function materialWithCourse(db: Awaited<ReturnType<typeof requireAdminAction>>["db"], materialId: number) {
  const { data } = await db
    .from("material")
    .select("storage_path, visibility, deleted_at, week(week_number, course(slug))")
    .eq("id", materialId)
    .single();
  if (!data) redirect("/admin");
  const m = data as MaterialWithCourse;
  return { ...m, slug: (m.week as { course: { slug: string } }).course.slug };
}

/**
 * "Delete" moves a material to Recently deleted (bottom of the course page):
 * off the website at once, file moved to the private bucket, and the
 * course page offers Undo. "Delete forever" (purgeMaterial) removes it.
 */
export async function deleteMaterial(materialId: number) {
  const { db } = await requireAdminAction();
  const m = await materialWithCourse(db, materialId);
  if (!m.deleted_at) {
    if (m.storage_path) await moveFile(db, m.storage_path, bucketFor(m.visibility), PRIVATE_BUCKET);
    const { error } = await db.from("material").update({ deleted_at: new Date().toISOString() }).eq("id", materialId);
    if (error) {
      if (m.storage_path) await moveFile(db, m.storage_path, PRIVATE_BUCKET, bucketFor(m.visibility)).catch(() => {});
      throw new Error(`Could not delete: ${error.message}`);
    }
    updateTag(CONTENT_TAG);
  }
  redirect(`/admin/courses/${m.slug}?removed=${materialId}`);
}

export async function restoreMaterial(materialId: number) {
  const { db } = await requireAdminAction();
  const m = await materialWithCourse(db, materialId);
  if (m.deleted_at) {
    if (m.storage_path) await moveFile(db, m.storage_path, PRIVATE_BUCKET, bucketFor(m.visibility));
    const { error } = await db.from("material").update({ deleted_at: null }).eq("id", materialId);
    if (error) throw new Error(`Could not restore: ${error.message}`);
    updateTag(CONTENT_TAG);
  }
  redirect(`/admin/courses/${m.slug}?restored=${materialId}#material-${materialId}`);
}

export async function purgeMaterial(materialId: number) {
  const { db } = await requireAdminAction();
  const m = await materialWithCourse(db, materialId);
  const { error } = await db.from("material").delete().eq("id", materialId);
  if (error) throw new Error(`Could not delete: ${error.message}`);
  if (m.storage_path) await removeFile(db, m.storage_path, currentBucket(m));
  updateTag(CONTENT_TAG);
  redirect(`/admin/courses/${m.slug}#recently-deleted`);
}
