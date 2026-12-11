import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { addWeek, deleteMaterial, deleteWeek, saveWeek, updateCourse } from "@/app/admin/actions";
import { deleteCourse, moveMaterial } from "@/app/admin/course-actions";
import { ActionForm } from "@/components/admin/ActionForm";
import { AdminBar, NotAdmin } from "@/components/admin/AdminBar";
import { AdminLoading } from "@/components/admin/AdminLoading";
import { ConfirmButton } from "@/components/admin/ConfirmButton";
import { DeleteCourseForm } from "@/components/admin/DeleteCourseForm";
import { hintClass, inputClass, labelClass, secondaryButton } from "@/components/admin/ui";
import { TYPE_LABELS } from "@/components/MaterialMeta";
import { requireAdminPage } from "@/lib/admin/auth";
import { fileNameOf } from "@/lib/admin/storage";
import type { MaterialRow, VisibilityDb } from "@/lib/database.types";
import { fromDbEnum } from "@/lib/db-enums";

export default function AdminCoursePage(props: PageProps<"/admin/courses/[slug]">) {
  return (
    <Suspense fallback={<AdminLoading />}>
      <AdminCourse params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}

const SECTION_LABELS = { instructor: "Instructor materials", lab: "Lab content", oer: "External OER resources" };
/** The order the website shows the sections in. */
const SECTION_ORDER = { instructor: 0, lab: 1, oer: 2 };

async function AdminCourse({
  params,
  searchParams,
}: {
  params: PageProps<"/admin/courses/[slug]">["params"];
  searchParams: PageProps<"/admin/courses/[slug]">["searchParams"];
}) {
  const session = await requireAdminPage();
  if (session.status !== "admin") return <NotAdmin email={session.email} />;
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const openWeek = Number(query.week);
  const savedId = Number(query.saved);
  const movedId = Number(query.moved);

  const [{ data: course, error }, { data: departments }] = await Promise.all([
    session.db
      .from("course")
      .select(
        "id, code, slug, title, instructor, description, has_lab, sharing_mode, published, department_id, department(name), week(id, week_number, topic, subtopics, learning_objectives, material(id, title, type, section, url, storage_path, source, licence_note, visibility, position))",
      )
      .eq("slug", slug)
      .maybeSingle(),
    session.db.from("department").select("id, name").order("name"),
  ]);
  if (error) throw new Error(error.message);
  if (!course) notFound();

  const weeks = [...course.week].sort((a, b) => a.week_number - b.week_number);
  const department = course.department as unknown as { name: string } | null;
  const nextWeek = Math.min(16, (weeks.at(-1)?.week_number ?? 0) + 1);
  const allMaterials = weeks.flatMap((w) => w.material);

  return (
    <div className="space-y-8">
      <AdminBar email={session.email} crumbs={[{ label: course.code }]} />

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-stone-700">
            <span className="text-crimson-700">{course.code}</span> · {department?.name}
          </p>
          <h1 className="text-2xl font-bold text-stone-900 sm:text-3xl">{course.title}</h1>
        </div>
        <Link href={`/courses/${course.slug}`} prefetch={false} className={secondaryButton}>
          View on website
        </Link>
      </div>

      {query.created === "1" && (
        <p role="status" className="rounded-md bg-emerald-50 p-3 text-sm text-emerald-900 ring-1 ring-emerald-200">
          <strong>Course created.</strong>{" "}
          {course.published
            ? "It is already on the website."
            : "It is not on the website yet: check the weeks and materials, then tick Published in the course settings."}
        </p>
      )}
      {query.renamed === "1" && (
        <p role="status" className="rounded-md bg-emerald-50 p-3 text-sm text-emerald-900 ring-1 ring-emerald-200">
          <strong>Course saved.</strong> Its web address is now <code>/courses/{course.slug}</code>; links to the old
          address no longer work.
        </p>
      )}

      <section aria-labelledby="settings-heading" className="rounded-lg border border-stone-200 bg-white p-5">
        <h2 id="settings-heading" className="text-lg font-bold text-stone-900">
          Course settings
        </h2>
        <ActionForm action={updateCourse.bind(null, course.id, course.slug)} submitLabel="Save course" className="mt-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="course-code" className={labelClass}>Course code</label>
              <input
                id="course-code"
                name="code"
                required
                defaultValue={course.code}
                className={inputClass}
                aria-describedby="code-hint"
              />
              <p id="code-hint" className={hintClass}>
                Also the web address (/courses/{course.slug}). Changing it breaks links to the old address.
              </p>
            </div>
            <div>
              <label htmlFor="course-department" className={labelClass}>Department</label>
              <select
                id="course-department"
                name="department_id"
                defaultValue={course.department_id}
                className={inputClass}
              >
                {(departments ?? []).map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="course-title" className={labelClass}>Title</label>
              <input id="course-title" name="title" required defaultValue={course.title} className={inputClass} />
            </div>
            <div>
              <label htmlFor="course-instructor" className={labelClass}>Instructor</label>
              <input id="course-instructor" name="instructor" defaultValue={course.instructor} className={inputClass} />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="course-description" className={labelClass}>Description</label>
              <textarea
                id="course-description"
                name="description"
                rows={4}
                defaultValue={course.description}
                className={inputClass}
                aria-describedby="description-hint"
              />
              <p id="description-hint" className={hintClass}>
                Copy it from the official syllabus. Empty shows &quot;Course description will be added…&quot;.
              </p>
            </div>
            <div>
              <label htmlFor="course-sharing" className={labelClass}>Sharing mode (instructor&apos;s permission)</label>
              <select id="course-sharing" name="sharing_mode" defaultValue={course.sharing_mode} className={inputClass}>
                <option value="full">Instructor materials: everything approved can be public</option>
                <option value="agu_only">AGU students only: the course&apos;s own files are restricted</option>
                <option value="syllabus_only">Syllabus only: no materials are shown at all</option>
              </select>
            </div>
            <div className="flex flex-col justify-end gap-2 text-sm text-stone-800">
              <label className="flex items-center gap-2">
                <input type="checkbox" name="has_lab" defaultChecked={course.has_lab} className="accent-crimson-600" />
                Has a lab (shows the Lab content section)
              </label>
              <label className="flex items-center gap-2">
                <input type="checkbox" name="published" defaultChecked={course.published} className="accent-crimson-600" />
                Published (shown on the website)
              </label>
            </div>
          </div>
        </ActionForm>
      </section>

      <section aria-labelledby="weeks-heading">
        <h2 id="weeks-heading" className="text-lg font-bold text-stone-900">
          Weeks and materials
        </h2>
        {course.sharing_mode === "syllabus_only" && (
          <p className="mt-2 rounded-md bg-stone-100 p-3 text-sm text-stone-800">
            This course is <strong>syllabus only</strong>: the website shows the weekly topics but no materials, even
            public ones.
          </p>
        )}
        <div className="mt-3 space-y-3">
          {weeks.map((week) => {
            const materials = [...week.material].sort(
              (a, b) => SECTION_ORDER[a.section] - SECTION_ORDER[b.section] || a.position - b.position || a.id - b.id,
            );
            return (
              <details
                key={week.id}
                id={`week-${week.week_number}`}
                open={openWeek === week.week_number}
                className="group scroll-mt-4 rounded-lg border border-stone-200 bg-white"
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3">
                  <span>
                    <span className="text-sm font-semibold text-crimson-700">Week {week.week_number}</span>{" "}
                    <span className="font-semibold text-stone-900">{week.topic}</span>
                  </span>
                  <span className="shrink-0 text-sm text-stone-600">
                    {materials.length} {materials.length === 1 ? "material" : "materials"}
                    <span aria-hidden="true" className="ml-2 inline-block transition-transform group-open:rotate-90">
                      ›
                    </span>
                  </span>
                </summary>

                <div className="space-y-5 border-t border-stone-200 px-4 py-4">
                  {materials.length === 0 ? (
                    <p className="text-sm text-stone-700">No materials in this week yet.</p>
                  ) : (
                    <ul className="divide-y divide-stone-100 rounded-md border border-stone-200">
                      {materials.map((m, i) => (
                        <MaterialRowItem
                          key={m.id}
                          material={m}
                          highlighted={m.id === savedId}
                          moved={m.id === movedId}
                          canMoveUp={materials[i - 1]?.section === m.section}
                          canMoveDown={materials[i + 1]?.section === m.section}
                        />
                      ))}
                    </ul>
                  )}
                  <Link
                    href={`/admin/courses/${course.slug}/materials/new?week=${week.id}`}
                    className={secondaryButton}
                  >
                    + Add material to week {week.week_number}
                  </Link>

                  <details className="rounded-md bg-stone-50 p-3">
                    <summary className="cursor-pointer text-sm font-semibold text-stone-800">
                      Edit topic, subtopics and objectives
                    </summary>
                    <ActionForm action={saveWeek.bind(null, week.id)} submitLabel="Save week" className="mt-3">
                      <div className="grid gap-4">
                        <div>
                          <label htmlFor={`topic-${week.id}`} className={labelClass}>Topic</label>
                          <input id={`topic-${week.id}`} name="topic" required defaultValue={week.topic} className={inputClass} />
                        </div>
                        <div>
                          <label htmlFor={`subtopics-${week.id}`} className={labelClass}>Subtopics (one per line)</label>
                          <textarea
                            id={`subtopics-${week.id}`}
                            name="subtopics"
                            rows={4}
                            defaultValue={week.subtopics.join("\n")}
                            className={inputClass}
                          />
                        </div>
                        <div>
                          <label htmlFor={`objectives-${week.id}`} className={labelClass}>Learning objectives</label>
                          <input
                            id={`objectives-${week.id}`}
                            name="objectives"
                            defaultValue={week.learning_objectives.join(", ")}
                            className={inputClass}
                            aria-describedby={`objectives-hint-${week.id}`}
                          />
                          <p id={`objectives-hint-${week.id}`} className={hintClass}>
                            Separated by commas, e.g. LO1, LO2.
                          </p>
                        </div>
                      </div>
                    </ActionForm>
                    <form action={deleteWeek.bind(null, week.id, course.slug)} className="mt-4 border-t border-stone-200 pt-3">
                      <ConfirmButton
                        label={`Delete week ${week.week_number}`}
                        question={`Delete week ${week.week_number} and all ${materials.length} of its materials? This cannot be undone.`}
                      />
                    </form>
                  </details>
                </div>
              </details>
            );
          })}
        </div>

        <div className="mt-4 rounded-lg border border-dashed border-stone-300 bg-white p-4">
          <h3 className="font-semibold text-stone-900">Add a week</h3>
          <ActionForm action={addWeek.bind(null, course.id, course.slug)} submitLabel="Add week" className="mt-3">
            <div className="grid gap-4 sm:grid-cols-[8rem_1fr]">
              <div>
                <label htmlFor="new-week-number" className={labelClass}>Week</label>
                <input
                  id="new-week-number"
                  name="week_number"
                  type="number"
                  min={1}
                  max={16}
                  required
                  defaultValue={nextWeek}
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="new-week-topic" className={labelClass}>Topic</label>
                <input id="new-week-topic" name="topic" required className={inputClass} />
              </div>
            </div>
          </ActionForm>
        </div>
      </section>

      <section aria-labelledby="delete-heading" className="rounded-lg border border-crimson-200 bg-white p-5">
        <h2 id="delete-heading" className="text-lg font-bold text-crimson-800">
          Delete this course
        </h2>
        <DeleteCourseForm
          action={deleteCourse.bind(null, course.id)}
          code={course.code}
          weeks={weeks.length}
          materials={allMaterials.length}
          files={allMaterials.filter((m) => m.storage_path).length}
        />
      </section>
    </div>
  );
}

const VISIBILITY_STYLES: Record<VisibilityDb, [string, string]> = {
  public: ["Everyone", "bg-emerald-50 text-emerald-900 ring-emerald-200"],
  agu_only: ["AGU only", "bg-crimson-50 text-crimson-800 ring-crimson-200"],
  hidden: ["Hidden", "bg-stone-100 text-stone-700 ring-stone-300"],
};

function MaterialRowItem({
  material: m,
  highlighted,
  moved,
  canMoveUp,
  canMoveDown,
}: {
  material: Pick<MaterialRow, "id" | "title" | "type" | "section" | "url" | "storage_path" | "source" | "visibility">;
  highlighted: boolean;
  moved: boolean;
  canMoveUp: boolean;
  canMoveDown: boolean;
}) {
  const small = secondaryButton.replace("px-4 py-2", "px-3 py-1.5");
  const [visibilityLabel, visibilityClass] = VISIBILITY_STYLES[m.visibility];
  const where = m.url
    ? `Link: ${new URL(m.url).hostname.replace(/^www\./, "")}`
    : m.storage_path
      ? `File: ${fileNameOf(m.storage_path)}`
      : "Coming soon (no link yet)";
  return (
    <li
      id={`material-${m.id}`}
      className={`flex scroll-mt-4 flex-wrap items-center justify-between gap-3 px-3 py-3 ${highlighted || moved ? "bg-emerald-50" : ""}`}
    >
      <div className="min-w-0">
        <p className="font-medium text-stone-900">
          {m.title}
          {highlighted && (
            <span role="status" className="ml-2 text-sm font-semibold text-emerald-800">
              Saved
            </span>
          )}
        </p>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-stone-700">
          <span className={`rounded px-1.5 py-0.5 font-semibold ring-1 ${visibilityClass}`}>{visibilityLabel}</span>
          <span>{TYPE_LABELS[fromDbEnum(m.type)]}</span>
          <span aria-hidden="true">·</span>
          <span>{SECTION_LABELS[m.section]}</span>
          <span aria-hidden="true">·</span>
          <span className="break-all">{where}</span>
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <div className="flex gap-1" role="group" aria-label={`Order of “${m.title}”`}>
          <form action={moveMaterial.bind(null, m.id, "up")}>
            <button
              type="submit"
              disabled={!canMoveUp}
              aria-label={`Move “${m.title}” up`}
              title="Move up"
              className={`${small} px-2 disabled:cursor-not-allowed disabled:opacity-40`}
            >
              <span aria-hidden="true">↑</span>
            </button>
          </form>
          <form action={moveMaterial.bind(null, m.id, "down")}>
            <button
              type="submit"
              disabled={!canMoveDown}
              aria-label={`Move “${m.title}” down`}
              title="Move down"
              className={`${small} px-2 disabled:cursor-not-allowed disabled:opacity-40`}
            >
              <span aria-hidden="true">↓</span>
            </button>
          </form>
        </div>
        <Link href={`/admin/materials/${m.id}`} className={small}>
          Edit
        </Link>
        <form action={deleteMaterial.bind(null, m.id)}>
          <ConfirmButton label="Delete" question={`Delete “${m.title}”? An uploaded file is deleted too.`} />
        </form>
      </div>
    </li>
  );
}
