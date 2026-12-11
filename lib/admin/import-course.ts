import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import { toDbEnum } from "@/lib/db-enums";
import type { Course } from "@/lib/types";

/**
 * Writes a course from the spreadsheet importer (lib/import/syllabus.ts) to
 * the database: the course, its weeks, then their materials. The Supabase
 * client has no transactions, so when a later step fails the course is
 * deleted again (its weeks and materials go with it: on delete cascade).
 */
export async function insertImportedCourse(
  db: SupabaseClient<Database>,
  course: Course,
  departmentId: number,
  published: boolean,
): Promise<{ id: number } | { error: string }> {
  const { data: created, error } = await db
    .from("course")
    .insert({
      department_id: departmentId,
      code: course.code,
      slug: course.slug,
      title: course.title,
      instructor: course.instructor,
      description: course.description,
      has_lab: course.hasLab,
      sharing_mode: toDbEnum(course.sharingMode),
      published,
    })
    .select("id")
    .single();
  if (error) {
    return { error: error.code === "23505" ? `${course.code} already exists.` : error.message };
  }

  const undo = async (message: string) => {
    await db.from("course").delete().eq("id", created.id);
    return { error: message };
  };

  if (course.weeks.length === 0) return { id: created.id };
  const { data: weeks, error: weekError } = await db
    .from("week")
    .insert(
      course.weeks.map((w) => ({
        course_id: created.id,
        week_number: w.number,
        topic: w.topic,
        subtopics: w.subtopics,
        learning_objectives: w.objectives,
      })),
    )
    .select("id, week_number");
  if (weekError) return undo(`Could not add the weeks: ${weekError.message}`);

  const weekId = new Map(weeks.map((w) => [w.week_number, w.id]));
  const materials = course.weeks.flatMap((w) =>
    w.materials.map((m, i) => ({
      week_id: weekId.get(w.number)!,
      title: m.title,
      type: toDbEnum(m.type),
      section: toDbEnum(m.section),
      url: m.url ?? null,
      source: m.source,
      licence_note: m.license,
      visibility: toDbEnum(m.visibility),
      position: i,
    })),
  );
  if (materials.length) {
    const { error: materialError } = await db.from("material").insert(materials);
    if (materialError) return undo(`Could not add the materials: ${materialError.message}`);
  }
  return { id: created.id };
}
