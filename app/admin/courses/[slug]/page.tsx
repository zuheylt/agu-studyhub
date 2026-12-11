import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import {
  addWeek,
  deleteMaterial,
  deleteWeek,
  purgeMaterial,
  restoreMaterial,
  saveWeek,
  setPublished,
  updateCourse,
} from "@/app/admin/actions";
import { deleteCourse, moveMaterial } from "@/app/admin/course-actions";
import { ActionForm } from "@/components/admin/ActionForm";
import { AdminBar, NotAdmin } from "@/components/admin/AdminBar";
import { AdminLoading } from "@/components/admin/AdminLoading";
import { ConfirmButton } from "@/components/admin/ConfirmButton";
import { DeleteCourseForm } from "@/components/admin/DeleteCourseForm";
import {
  dangerButton,
  hintClass,
  inputClass,
  labelClass,
  primaryButton,
  secondaryButton,
  SHARING_CHOICES,
} from "@/components/admin/ui";
import { TYPE_LABELS } from "@/components/MaterialMeta";
import { requireAdminPage } from "@/lib/admin/auth";
import { fileNameOf } from "@/lib/admin/storage";
import type { MaterialRow, SectionDb, VisibilityDb } from "@/lib/database.types";
import { fromDbEnum } from "@/lib/db-enums";

export default function AdminCoursePage(props: PageProps<"/admin/courses/[slug]">) {
  return (
    <Suspense fallback={<AdminLoading />}>
      <AdminCourse params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}

/** Same names and order as the course page on the website. */
const SECTIONS: [SectionDb, string][] = [
  ["instructor", "Instructor materials"],
  ["lab", "Lab content"],
  ["oer", "External resources"],
];

const small = secondaryButton.replace("px-4 py-2", "px-3 py-1.5");

type Material = Pick<
  MaterialRow,
  "id" | "title" | "type" | "section" | "url" | "storage_path" | "source" | "visibility" | "position" | "deleted_at"
>;

function Banner({ children }: { children: React.ReactNode }) {
  return (
    <p role="status" className="rounded-md bg-emerald-50 p-3 text-sm text-emerald-900 ring-1 ring-emerald-200">
      {children}
    </p>
  );
}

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
  const savedId = Number(query.saved);
  const movedId = Number(query.moved);
  const restoredId = Number(query.restored);
  const removedId = Number(query.removed);

  const [{ data: course, error }, { data: departments }] = await Promise.all([
    session.db
      .from("course")
      .select(
        "id, code, slug, title, instructor, description, has_lab, sharing_mode, published, department_id, department(name), week(id, week_number, topic, subtopics, learning_objectives, material(id, title, type, section, url, storage_path, source, visibility, position, deleted_at))",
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
  const all = weeks.flatMap((w) => (w.material as Material[]).map((m) => ({ ...m, weekNumber: w.week_number })));
  const deleted = all
    .filter((m) => m.deleted_at)
    .sort((a, b) => (b.deleted_at ?? "").localeCompare(a.deleted_at ?? ""));
  const removed = deleted.find((m) => m.id === removedId);

  return (
    <div className="space-y-8">
      <AdminBar email={session.email} crumbs={[{ label: course.code }]} />

      {/* ------------------------------------------------ Title and status */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-stone-700">
              <span className="text-crimson-700">{course.code}</span> · {department?.name}
            </p>
            <h1 className="text-2xl font-bold text-stone-900 sm:text-3xl">{course.title}</h1>
            <a href="#details" className="mt-1 inline-block text-sm font-medium text-crimson-700 underline">
              Edit title, description, instructor…
            </a>
          </div>
          <Link href={`/courses/${course.slug}`} prefetch={false} className={secondaryButton}>
            View on website
          </Link>
        </div>

        {course.published ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-emerald-50 p-4 ring-1 ring-emerald-200">
            <p className="text-sm text-emerald-950">
              <strong className="font-semibold">On the website.</strong> Students can see this course. Changes you
              make here appear on the website straight away.
            </p>
            <form action={setPublished.bind(null, course.id, course.slug, false)}>
              <ConfirmButton
                label="Take off the website"
                pendingLabel="Taking off…"
                question={`Take ${course.code} off the website? Nothing is deleted; you can publish it again at any time.`}
              />
            </form>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-amber-50 p-4 ring-1 ring-amber-300">
            <p className="text-sm text-amber-950">
              <strong className="font-semibold">Draft: not on the website.</strong> Students cannot see this course
              yet. Add its weeks and materials, then publish it.
              {weeks.length === 0 && " (It has no weeks yet.)"}
            </p>
            <form action={setPublished.bind(null, course.id, course.slug, true)}>
              <button type="submit" className={primaryButton}>
                Publish course
              </button>
            </form>
          </div>
        )}

        {query.created === "1" && <Banner><strong>Course created.</strong> It is a draft until you publish it.</Banner>}
        {query.published === "1" && <Banner><strong>Published.</strong> {course.code} is now on the website.</Banner>}
        {query.unpublished === "1" && <Banner><strong>Taken off the website.</strong> Nothing was deleted.</Banner>}
        {query.renamed === "1" && (
          <Banner>
            <strong>Course saved.</strong> Its web address is now <code>/courses/{course.slug}</code>; links to the old
            address no longer work.
          </Banner>
        )}
        {removed && (
          <div role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-stone-100 p-3 text-sm text-stone-900 ring-1 ring-stone-300">
            <span>
              <strong>“{removed.title}” deleted.</strong> It is in Recently deleted at the bottom of this page.
            </span>
            <form action={restoreMaterial.bind(null, removed.id)}>
              <button type="submit" className={small}>
                Undo
              </button>
            </form>
          </div>
        )}
        {course.sharing_mode === "syllabus_only" && (
          <p className="rounded-md bg-stone-100 p-3 text-sm text-stone-800">
            This course is <strong>syllabus only</strong> (the instructor did not allow materials): the website shows
            the weekly topics, but none of the materials below. Change this under{" "}
            <a href="#details" className="underline">course details</a> if the instructor agrees.
          </p>
        )}
      </div>

      {/* ------------------------------------------------ Weeks */}
      <section aria-labelledby="weeks-heading" className="space-y-4">
        <div>
          <h2 id="weeks-heading" className="text-xl font-bold text-stone-900">
            Weeks and materials
          </h2>
          <p className="mt-1 text-sm text-stone-700">
            Materials are listed in the order students see them. Use ↑ ↓ to change the order.
          </p>
        </div>

        {weeks.length > 3 && (
          <nav aria-label="Go to week" className="flex flex-wrap items-center gap-1.5 text-sm">
            <span className="mr-1 text-stone-700">Go to week:</span>
            {weeks.map((w) => (
              <a
                key={w.id}
                href={`#week-${w.week_number}`}
                className="rounded border border-stone-300 bg-white px-2 py-0.5 font-medium text-stone-800 hover:border-crimson-600 hover:text-crimson-700"
              >
                {w.week_number}
              </a>
            ))}
          </nav>
        )}

        {weeks.length === 0 && (
          <p className="rounded-lg border border-dashed border-stone-300 bg-white p-4 text-sm text-stone-700">
            This course has no weeks yet. Add the first one below.
          </p>
        )}

        {weeks.map((week) => {
          const materials = (week.material as Material[]).filter((m) => !m.deleted_at);
          return (
            <section
              key={week.id}
              id={`week-${week.week_number}`}
              aria-labelledby={`week-${week.week_number}-heading`}
              className="scroll-mt-4 rounded-lg border border-stone-200 bg-white"
            >
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-stone-100 px-4 py-3">
                <h3 id={`week-${week.week_number}-heading`} className="min-w-0">
                  <span className="block text-sm font-semibold text-crimson-700">Week {week.week_number}</span>
                  <span className="font-semibold text-stone-900">{week.topic}</span>
                </h3>
                <Link
                  href={`/admin/courses/${course.slug}/materials/new?week=${week.id}`}
                  className={primaryButton.replace("px-4 py-2", "px-3 py-1.5")}
                  aria-label={`Add material to week ${week.week_number}`}
                >
                  + Add material
                </Link>
              </div>

              <div className="space-y-4 px-4 py-4">
                {materials.length === 0 ? (
                  <p className="text-sm text-stone-600">No materials in this week yet.</p>
                ) : (
                  SECTIONS.map(([section, label]) => {
                    const list = materials
                      .filter((m) => m.section === section)
                      .sort((a, b) => a.position - b.position || a.id - b.id);
                    if (list.length === 0) return null;
                    return (
                      <div key={section}>
                        <h4 className="text-xs font-semibold uppercase tracking-wide text-stone-600">{label}</h4>
                        <ul className="mt-1.5 divide-y divide-stone-100 rounded-md border border-stone-200">
                          {list.map((m, i) => (
                            <MaterialRowItem
                              key={m.id}
                              material={m}
                              note={
                                m.id === savedId ? "Saved" : m.id === movedId ? "Moved" : m.id === restoredId ? "Restored" : null
                              }
                              canMoveUp={i > 0}
                              canMoveDown={i < list.length - 1}
                            />
                          ))}
                        </ul>
                      </div>
                    );
                  })
                )}

                <details className="rounded-md bg-stone-50 px-3 py-2">
                  <summary className="cursor-pointer text-sm font-semibold text-stone-800">
                    Edit week {week.week_number} (topic, subtopics, objectives) or delete it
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
                          The codes from the syllabus, separated by commas, e.g. LO1, LO2.
                        </p>
                      </div>
                    </div>
                  </ActionForm>
                  <form action={deleteWeek.bind(null, week.id, course.slug)} className="mt-4 border-t border-stone-200 pt-3 pb-1">
                    <ConfirmButton
                      label={`Delete week ${week.week_number}`}
                      question={`Delete week ${week.week_number} and all ${materials.length} of its materials for good? This cannot be undone.`}
                    />
                  </form>
                </details>
              </div>
            </section>
          );
        })}

        <div className="rounded-lg border border-dashed border-stone-300 bg-white p-4">
          <h3 className="font-semibold text-stone-900">Add a week</h3>
          <ActionForm action={addWeek.bind(null, course.id, course.slug)} submitLabel="Add week" className="mt-3">
            <div className="grid gap-4 sm:grid-cols-[8rem_1fr]">
              <div>
                <label htmlFor="new-week-number" className={labelClass}>Week number</label>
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
                <input id="new-week-topic" name="topic" required placeholder="e.g. Cell structure" className={inputClass} />
              </div>
            </div>
          </ActionForm>
        </div>
      </section>

      {/* ------------------------------------------------ Course details */}
      <section id="details" aria-labelledby="settings-heading" className="scroll-mt-4 rounded-lg border border-stone-200 bg-white p-5">
        <h2 id="settings-heading" className="text-xl font-bold text-stone-900">
          Course details
        </h2>
        <ActionForm action={updateCourse.bind(null, course.id, course.slug)} submitLabel="Save course details" className="mt-4">
          <div className="grid gap-4 sm:grid-cols-2">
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
                Copy it from the official syllabus. If empty, the website says the description will be added later.
              </p>
            </div>
            <fieldset className="sm:col-span-2">
              <legend className={labelClass}>What did the instructor allow us to share?</legend>
              <div className="mt-2 grid gap-2 sm:grid-cols-3">
                {SHARING_CHOICES.map(([value, label, hint]) => (
                  <label
                    key={value}
                    className="flex gap-2 rounded-md border border-stone-300 bg-white p-3 has-[:checked]:border-crimson-600 has-[:checked]:bg-crimson-50"
                  >
                    <input
                      type="radio"
                      name="sharing_mode"
                      value={value}
                      defaultChecked={course.sharing_mode === value}
                      className="mt-1 accent-crimson-600"
                    />
                    <span>
                      <span className="block text-sm font-semibold text-stone-900">{label}</span>
                      <span className="block text-xs text-stone-600">{hint}</span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="flex items-center text-sm text-stone-800 sm:col-span-2">
              <label className="flex items-center gap-2">
                <input type="checkbox" name="has_lab" defaultChecked={course.has_lab} className="accent-crimson-600" />
                This course has a lab (adds a &quot;Lab content&quot; section)
              </label>
            </div>
            <div>
              <label htmlFor="course-code" className={labelClass}>Course code</label>
              <input id="course-code" name="code" required defaultValue={course.code} className={inputClass} aria-describedby="code-hint" />
              <p id="code-hint" className={hintClass}>
                Also the web address (/courses/{course.slug}). Changing it breaks links to the old address.
              </p>
            </div>
            <div>
              <label htmlFor="course-department" className={labelClass}>Department</label>
              <select id="course-department" name="department_id" defaultValue={course.department_id} className={inputClass}>
                {(departments ?? []).map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </ActionForm>
      </section>

      {/* ------------------------------------------------ Recently deleted */}
      {deleted.length > 0 && (
        <section id="recently-deleted" aria-labelledby="deleted-heading" className="scroll-mt-4 rounded-lg border border-stone-200 bg-white p-5">
          <h2 id="deleted-heading" className="text-xl font-bold text-stone-900">
            Recently deleted
          </h2>
          <p className="mt-1 text-sm text-stone-700">
            Not on the website. Restore puts a material back where it was; Delete forever cannot be undone.
          </p>
          <ul className="mt-3 divide-y divide-stone-100 rounded-md border border-stone-200">
            {deleted.map((m) => (
              <li key={m.id} className="flex flex-wrap items-center justify-between gap-3 px-3 py-3">
                <span className="min-w-0 text-sm">
                  <span className="font-medium text-stone-900">{m.title}</span>
                  <span className="block text-xs text-stone-600">Week {m.weekNumber}</span>
                </span>
                <span className="flex shrink-0 gap-2">
                  <form action={restoreMaterial.bind(null, m.id)}>
                    <button type="submit" className={small} aria-label={`Restore “${m.title}”`}>
                      Restore
                    </button>
                  </form>
                  <form action={purgeMaterial.bind(null, m.id)}>
                    <ConfirmButton
                      label="Delete forever"
                      ariaLabel={`Delete forever: “${m.title}”`}
                      question={`Delete “${m.title}” for good? An uploaded file is deleted too. This cannot be undone.`}
                    />
                  </form>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* ------------------------------------------------ Delete course */}
      <details className="rounded-lg border border-crimson-200 bg-white p-5">
        <summary className="cursor-pointer font-semibold text-crimson-800">Delete this course…</summary>
        <DeleteCourseForm
          action={deleteCourse.bind(null, course.id)}
          code={course.code}
          weeks={weeks.length}
          materials={all.length}
          files={all.filter((m) => m.storage_path).length}
        />
      </details>
    </div>
  );
}

const VISIBILITY_STYLES: Record<VisibilityDb, [string, string]> = {
  public: ["Everyone", "bg-emerald-50 text-emerald-900 ring-emerald-200"],
  agu_only: ["AGU students only", "bg-crimson-50 text-crimson-800 ring-crimson-200"],
  hidden: ["Hidden", "bg-stone-100 text-stone-700 ring-stone-300"],
};

function MaterialRowItem({
  material: m,
  note,
  canMoveUp,
  canMoveDown,
}: {
  material: Material;
  note: string | null;
  canMoveUp: boolean;
  canMoveDown: boolean;
}) {
  const [visibilityLabel, visibilityClass] = VISIBILITY_STYLES[m.visibility];
  const where = m.url
    ? `Link: ${new URL(m.url).hostname.replace(/^www\./, "")}`
    : m.storage_path
      ? `File: ${fileNameOf(m.storage_path)}`
      : "Coming soon (no file or link yet)";
  return (
    <li
      id={`material-${m.id}`}
      className={`flex scroll-mt-24 flex-wrap items-center justify-between gap-3 px-3 py-3 ${note ? "bg-emerald-50" : ""}`}
    >
      <div className="min-w-0">
        <p className="font-medium text-stone-900">
          {m.title}
          {note && (
            <span role="status" className="ml-2 text-sm font-semibold text-emerald-800">
              {note}
            </span>
          )}
        </p>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-stone-700">
          <span className={`rounded px-1.5 py-0.5 font-semibold ring-1 ${visibilityClass}`}>{visibilityLabel}</span>
          <span>{TYPE_LABELS[fromDbEnum(m.type)]}</span>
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
        <Link href={`/admin/materials/${m.id}`} className={small} aria-label={`Edit “${m.title}”`}>
          Edit
        </Link>
        <form action={deleteMaterial.bind(null, m.id)}>
          {/* No confirmation: it goes to Recently deleted and can be undone. */}
          <button type="submit" className={dangerButton} aria-label={`Delete “${m.title}”`}>
            Delete
          </button>
        </form>
      </div>
    </li>
  );
}
