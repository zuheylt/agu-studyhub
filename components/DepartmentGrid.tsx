import Link from "next/link";
import type { CourseSummary, Department } from "@/lib/types";

/** Department categories with their courses (FR-1: browse by department). */
export function DepartmentGrid({
  departments,
  courses,
}: {
  departments: Department[];
  courses: CourseSummary[];
}) {
  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {departments.map((dept) => {
        const list = courses.filter((c) => c.departmentId === dept.id);
        return (
          <li key={dept.id} className="rounded-lg border border-stone-300 bg-white">
            <div className="flex items-baseline justify-between gap-3 border-b border-stone-200 px-5 py-4">
              <h3 className="font-semibold text-stone-900">{dept.name}</h3>
              <span className="shrink-0 text-sm text-stone-600">
                {list.length} {list.length === 1 ? "course" : "courses"}
              </span>
            </div>
            {list.length > 0 ? (
              <ul className="divide-y divide-stone-100">
                {list.map((c) => (
                  <li key={c.slug}>
                    <Link
                      href={`/courses/${c.slug}`}
                      className="flex gap-3 px-5 py-3 text-sm hover:bg-crimson-50"
                    >
                      <span className="w-20 shrink-0 font-semibold text-crimson-700">{c.code}</span>
                      <span className="text-stone-800">{c.title}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-5 py-3 text-sm text-stone-600">No courses yet.</p>
            )}
          </li>
        );
      })}
    </ul>
  );
}
