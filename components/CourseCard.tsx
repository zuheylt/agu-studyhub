import Link from "next/link";
import type { CourseSummary } from "@/lib/types";
import { SharingBadge } from "./SharingBadge";

export function CourseCard({ course }: { course: CourseSummary }) {
  return (
    <article className="group relative flex h-full flex-col rounded-lg border border-stone-300 bg-white p-5 transition hover:border-crimson-600 hover:shadow-md focus-within:border-crimson-600">
      <p className="text-sm font-semibold tracking-wide text-crimson-700">{course.code}</p>
      <h3 className="mt-1 text-lg font-semibold text-stone-900">
        {/* The link covers the whole card; one tab stop per course. */}
        <Link href={`/courses/${course.slug}`} className="after:absolute after:inset-0 after:content-['']">
          {course.title}
        </Link>
      </h3>
      <p className="mt-1 text-sm text-stone-600">
        {course.departmentName}
        {course.instructor && <> · {course.instructor}</>}
      </p>
      <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-4">
        <SharingBadge mode={course.sharingMode} />
        <span className="text-sm text-stone-600">
          {course.weekCount > 0 ? `${course.weekCount} weeks` : "Weekly plan coming soon"}
        </span>
      </div>
    </article>
  );
}
