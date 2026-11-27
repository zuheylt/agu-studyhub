import Link from "next/link";
import type { ReactNode } from "react";
import type { Course, MaterialSection, Week } from "@/lib/types";
import { visibleMaterials } from "@/lib/visibility";
import { MaterialCard } from "./MaterialCard";

const SECTIONS: {
  id: MaterialSection;
  title: string;
  note: string;
  empty: string;
  tag?: string;
  style: string;
}[] = [
  {
    id: "instructor",
    title: "Instructor materials",
    note: "Lecture videos, slides and readings shared by the course instructor.",
    empty: "No instructor materials for this week yet.",
    tag: "Shared with instructor permission",
    style: "border-stone-300 bg-white",
  },
  {
    id: "lab",
    title: "Lab content",
    note: "Experiment explanations and lab resources.",
    empty: "No lab content for this week yet.",
    style: "border-dashed border-stone-400 bg-white",
  },
  {
    id: "oer",
    title: "External OER resources",
    note: "Openly licensed resources from other institutions, linked to their original location.",
    empty: "No external resources for this week yet.",
    tag: "Openly licensed",
    style: "border-stone-200 bg-surface-muted",
  },
];

/** The selected week: topic, subtopics, objectives (FR-2) and its three sections (FR-3). */
export function WeekContent({ course, week }: { course: Course; week: Week }) {
  const index = course.weeks.findIndex((w) => w.number === week.number);
  const previous = course.weeks[index - 1];
  const next = course.weeks[index + 1];

  return (
    <article aria-labelledby="week-heading" className="min-w-0">
      <p className="text-sm font-bold uppercase tracking-wider text-crimson-700">Week {week.number}</p>
      <h2 id="week-heading" className="mt-1 text-2xl font-bold text-stone-900 sm:text-3xl">
        {week.topic}
      </h2>

      <div className="mt-6 grid gap-6 md:grid-cols-2">
        <div>
          <h3 className="text-sm font-bold uppercase tracking-wider text-stone-600">Subtopics</h3>
          {week.subtopics.length > 0 ? (
            <ul className="mt-2 list-disc space-y-1 pl-5 text-stone-800 marker:text-crimson-600">
              {week.subtopics.map((s) => (
                <li key={s} className="first-letter:uppercase">
                  {s}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-stone-600">No subtopics listed.</p>
          )}
        </div>
        <div>
          <h3 className="text-sm font-bold uppercase tracking-wider text-stone-600">
            Learning objectives
          </h3>
          {week.objectives.length > 0 ? (
            <>
              <ul className="mt-2 flex flex-wrap gap-2" aria-label="Course learning outcomes covered">
                {week.objectives.map((o) => (
                  <li
                    key={o}
                    className="rounded border border-stone-300 bg-white px-2 py-0.5 text-sm font-semibold text-stone-800"
                  >
                    {o}
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-sm text-stone-600">
                Course learning outcomes covered this week. The full outcome statements will be
                added from the official syllabus.
              </p>
            </>
          ) : (
            <p className="mt-2 text-stone-600">No learning objectives listed for this week.</p>
          )}
        </div>
      </div>

      {course.sharingMode === "syllabus-only" ? (
        <SyllabusOnlyNotice />
      ) : (
        <div className="mt-8 space-y-5">
          {SECTIONS.filter((s) => s.id !== "lab" || course.hasLab).map((section) => {
            const materials = visibleMaterials(course, week.materials, section.id);
            return (
              <Section key={section.id} {...section}>
                {materials.length > 0 ? (
                  <ul className="space-y-3">
                    {materials.map((m) => (
                      <li key={m.id}>
                        <MaterialCard material={m} />
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-stone-600">{section.empty}</p>
                )}
              </Section>
            );
          })}
        </div>
      )}

      <nav aria-label="Previous and next week" className="mt-10 grid gap-3 border-t border-stone-200 pt-6 sm:grid-cols-2">
        {previous ? (
          <WeekLink week={previous} direction="previous" />
        ) : (
          <span className="hidden sm:block" />
        )}
        {next && <WeekLink week={next} direction="next" />}
      </nav>
    </article>
  );
}

function Section({
  id,
  title,
  note,
  tag,
  style,
  children,
}: {
  id: string;
  title: string;
  note: string;
  tag?: string;
  style: string;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={`section-${id}`} className={`rounded-lg border p-4 sm:p-5 ${style}`}>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 id={`section-${id}`} className="text-lg font-bold text-stone-900">
            {title}
          </h3>
          <p className="text-sm text-stone-600">{note}</p>
        </div>
        {tag && (
          <span className="rounded bg-stone-900 px-2.5 py-1 text-xs font-semibold text-white">{tag}</span>
        )}
      </div>
      {children}
    </section>
  );
}

/** FR-6: syllabus-only courses publish the description and weekly topics, no files. */
function SyllabusOnlyNotice() {
  return (
    <div role="note" className="mt-8 rounded-lg border border-stone-300 bg-stone-50 p-5">
      <h3 className="font-bold text-stone-900">Materials are not shared for this course</h3>
      <p className="mt-1 text-stone-700">
        At the instructor&apos;s request, only the course description and the weekly topics are
        published here. Lecture slides and other course files are available through the course
        itself.
      </p>
    </div>
  );
}

function WeekLink({ week, direction }: { week: Week; direction: "previous" | "next" }) {
  return (
    // Jumps back to the top of the week content (the links sit at the bottom).
    <Link
      href={`?week=${week.number}#week-content`}
      className={`rounded-md border border-stone-300 px-4 py-3 hover:border-crimson-600 ${
        direction === "next" ? "sm:text-right" : ""
      }`}
    >
      <span className="block text-sm text-stone-600">
        {direction === "next" ? "Next week →" : "← Previous week"}
      </span>
      <span className="font-semibold text-stone-900">
        Week {week.number}: {week.topic}
      </span>
    </Link>
  );
}
