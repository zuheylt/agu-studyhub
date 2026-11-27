"use client";

import { useId, useState, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { searchCourses } from "@/lib/search";
import type { CourseSummary } from "@/lib/types";
import { CourseCard } from "./CourseCard";

/**
 * Search bar that filters the course list as you type (FR-1). It works on
 * the course summaries only, so no material links reach the browser.
 *
 * `children` is the hero text shown above the input.
 */
export function SearchBar({
  courses,
  initialQuery = "",
  children,
}: {
  courses: CourseSummary[];
  initialQuery?: string;
  children?: ReactNode;
}) {
  const [query, setQuery] = useState(initialQuery);
  const inputId = useId();
  const results = searchCourses(courses, query);
  const trimmed = query.trim();

  return (
    <>
      <section className="border-b border-stone-200 bg-surface-muted">
        <div className="mx-auto max-w-3xl px-4 py-12 text-center sm:px-6 sm:py-16">
          {children}
          <form role="search" className="mt-8" onSubmit={(e) => e.preventDefault()}>
            <label htmlFor={inputId} className="sr-only">
              Search courses by code or name
            </label>
            <div className="relative">
              <SearchIcon />
              <input
                id={inputId}
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Course code or name, e.g. PHYS 101"
                autoComplete="off"
                aria-describedby={`${inputId}-status`}
                className="h-14 w-full rounded-lg border-2 border-stone-300 bg-white pl-12 pr-4 text-base text-stone-900 shadow-sm placeholder:text-stone-500 focus:border-crimson-600 sm:text-lg"
              />
            </div>
          </form>
        </div>
      </section>

      <section id="courses" aria-labelledby="courses-heading" className="mx-auto w-full max-w-6xl px-4 pt-10 sm:px-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="courses-heading" className="text-2xl font-bold text-stone-900">
            {trimmed ? "Search results" : "Available courses"}
          </h2>
          <p id={`${inputId}-status`} role="status" className="text-sm text-stone-600">
            {trimmed
              ? `${results.length} ${results.length === 1 ? "course matches" : "courses match"} “${trimmed}”`
              : `${courses.length} courses`}
          </p>
        </div>
        {results.length > 0 ? (
          <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {results.map((course) => (
              <li key={course.slug}>
                <CourseCard course={course} />
              </li>
            ))}
          </ul>
        ) : (
          <div className="mt-5 rounded-lg border border-dashed border-stone-300 px-6 py-10 text-center">
            <p className="font-medium text-stone-900">No courses match “{trimmed}”.</p>
            <p className="mt-1 text-sm text-stone-600">
              Try a course code such as PHYS 101 or part of a course name, such as “calculus”.
            </p>
            <button
              type="button"
              onClick={() => setQuery("")}
              className="mt-4 rounded-md border border-stone-300 px-4 py-2 text-sm font-medium text-stone-800 hover:border-crimson-600 hover:text-crimson-700"
            >
              Show all courses
            </button>
          </div>
        )}
      </section>
    </>
  );
}

/**
 * Reads ?q= (sent by the header search on course pages) as the starting
 * query. Must be wrapped in <Suspense>; the fallback is a plain <SearchBar>.
 */
export function SearchBarFromUrl(props: { courses: CourseSummary[]; children?: ReactNode }) {
  const q = useSearchParams().get("q") ?? "";
  return <SearchBar {...props} initialQuery={q} />;
}

function SearchIcon() {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="currentColor"
      aria-hidden="true"
      className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-stone-500"
    >
      <path
        fillRule="evenodd"
        d="M9 3.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11ZM2 9a7 7 0 1 1 12.45 4.39l3.33 3.33a.75.75 0 1 1-1.06 1.06l-3.33-3.33A7 7 0 0 1 2 9Z"
        clipRule="evenodd"
      />
    </svg>
  );
}
