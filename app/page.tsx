import { Suspense } from "react";
import { DepartmentGrid } from "@/components/DepartmentGrid";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { SearchBar, SearchBarFromUrl } from "@/components/SearchBar";
import { SharingBadge, sharingModeDescription } from "@/components/SharingBadge";
import { getCourseSummaries, getDepartments } from "@/lib/data";
import type { SharingMode } from "@/lib/types";

export default async function Home() {
  const [courses, departments] = await Promise.all([getCourseSummaries(), getDepartments()]);

  const hero = (
    <>
      <h1 className="text-3xl font-bold tracking-tight text-stone-900 sm:text-4xl">
        Find learning materials for any AGU course
      </h1>
      <p className="mx-auto mt-4 max-w-2xl text-base text-stone-700 sm:text-lg">
        Instructor-approved materials and open educational resources, organised by course code
        and week.
      </p>
    </>
  );

  return (
    <>
      <Header />
      <main id="main" className="flex-1">
        {/* The static page renders the full list; ?q= from the header search
            fills in the box once the page is running in the browser. */}
        <Suspense fallback={<SearchBar courses={courses}>{hero}</SearchBar>}>
          <SearchBarFromUrl courses={courses}>{hero}</SearchBarFromUrl>
        </Suspense>

        <section
          id="departments"
          aria-labelledby="departments-heading"
          className="mx-auto w-full max-w-6xl px-4 pt-12 sm:px-6"
        >
          <h2 id="departments-heading" className="text-2xl font-bold text-stone-900">
            Browse by department
          </h2>
          <div className="mt-5">
            <DepartmentGrid departments={departments} courses={courses} />
          </div>
        </section>

        <section id="about" aria-labelledby="about-heading" className="mx-auto w-full max-w-6xl px-4 pt-12 sm:px-6">
          <h2 id="about-heading" className="text-2xl font-bold text-stone-900">
            How materials are shared
          </h2>
          <p className="mt-2 max-w-3xl text-stone-700">
            Each instructor decides what we may publish. Every course shows one of these labels, and
            every material shows its source and licence or permission note.
          </p>
          <dl className="mt-5 grid gap-4 sm:grid-cols-3">
            {(["full", "agu-only", "syllabus-only"] as SharingMode[]).map((mode) => (
              <div key={mode} className="rounded-lg border border-stone-200 p-4">
                <dt>
                  <SharingBadge mode={mode} />
                </dt>
                <dd className="mt-2 text-sm text-stone-700">{sharingModeDescription(mode)}</dd>
              </div>
            ))}
          </dl>
        </section>
      </main>
      <Footer />
    </>
  );
}
