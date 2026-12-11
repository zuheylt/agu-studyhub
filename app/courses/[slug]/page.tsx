import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { SharingBadge } from "@/components/SharingBadge";
import { WeekContent } from "@/components/WeekContent";
import { WeekNav, type WeekNavItem } from "@/components/WeekNav";
import { getCourse, getCourses, getDepartment } from "@/lib/data";
import type { Course } from "@/lib/types";

/** Every course is prerendered at build time; unknown slugs get the 404 page. */
export async function generateStaticParams() {
  return (await getCourses()).map((course) => ({ slug: course.slug }));
}

export async function generateMetadata(props: PageProps<"/courses/[slug]">): Promise<Metadata> {
  const { slug } = await props.params;
  const course = await getCourse(slug);
  if (!course) return { title: "Course not found · AGU StudyHub" };
  return {
    title: `${course.code} ${course.title} · AGU StudyHub`,
    description:
      course.description ||
      `Weekly topics and materials for ${course.code} ${course.title} at Abdullah Gül University.`,
  };
}

export default function CoursePage(props: PageProps<"/courses/[slug]">) {
  // Header and footer are the same for every course. The course itself is
  // read from the URL inside a Suspense boundary, so Next.js can prerender
  // this page again whenever the content changes in /admin (and use the
  // header + skeleton as an instant shell for courses added later).
  return (
    <>
      <Header showSearch />
      <main id="main" className="flex-1">
        <Suspense fallback={<CourseSkeleton />}>
          <CourseBody params={props.params} searchParams={props.searchParams} />
        </Suspense>
      </main>
      <Footer />
    </>
  );
}

async function CourseBody({
  params,
  searchParams,
}: {
  params: PageProps<"/courses/[slug]">["params"];
  searchParams: PageProps<"/courses/[slug]">["searchParams"];
}) {
  const { slug } = await params;
  const course = await getCourse(slug);
  if (!course) notFound();
  const department = await getDepartment(course.departmentId);

  return (
    <>
      <CourseHeader course={course} departmentName={department?.name ?? ""} />

      {course.weeks.length === 0 ? (
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
          <div className="rounded-lg border border-dashed border-stone-300 px-6 py-10 text-center">
            <p className="font-semibold text-stone-900">The weekly plan for this course is being prepared.</p>
            <p className="mt-1 text-stone-600">Weekly topics and materials will appear here once they are added.</p>
          </div>
        </div>
      ) : (
        <div className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)] gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-10 lg:py-10">
          {/* Only the selected week depends on the URL (?week=3), so it
              streams in; the course header above stays in the static shell. */}
          <Suspense fallback={<WeekLayout course={course} selected={null} />}>
            <SelectedWeek course={course} searchParams={searchParams} />
          </Suspense>
        </div>
      )}
    </>
  );
}

function CourseSkeleton() {
  return (
    <div aria-hidden="true" className="border-b border-stone-200 bg-surface-muted motion-safe:animate-pulse">
      <div className="mx-auto max-w-6xl space-y-3 px-4 py-6 sm:px-6 sm:py-8">
        <div className="h-4 w-40 rounded bg-stone-200" />
        <div className="h-4 w-64 rounded bg-stone-200" />
        <div className="h-9 w-2/3 rounded bg-stone-200" />
        <div className="h-4 w-full max-w-3xl rounded bg-stone-200" />
      </div>
    </div>
  );
}

async function SelectedWeek({
  course,
  searchParams,
}: {
  course: Course;
  searchParams: PageProps<"/courses/[slug]">["searchParams"];
}) {
  const { week } = await searchParams;
  const requested = Number.parseInt(Array.isArray(week) ? week[0] : (week ?? ""), 10);
  // Missing or unknown week numbers fall back to the first week.
  const selected = course.weeks.some((w) => w.number === requested) ? requested : course.weeks[0].number;
  return <WeekLayout course={course} selected={selected} />;
}

function WeekLayout({ course, selected }: { course: Course; selected: number | null }) {
  // Only number and topic go to the client component, never materials.
  const navItems: WeekNavItem[] = course.weeks.map(({ number, topic }) => ({ number, topic }));
  const week = course.weeks.find((w) => w.number === selected);
  return (
    <>
      <div className="sticky top-16 z-20 -mx-4 border-b border-stone-200 bg-white/95 px-4 pt-3 backdrop-blur lg:static lg:mx-0 lg:border-0 lg:bg-transparent lg:p-0 lg:backdrop-blur-none">
        <WeekNav weeks={navItems} selected={selected} />
      </div>
      <div id="week-content" className="min-w-0">
        {week ? <WeekContent course={course} week={week} /> : <WeekSkeleton />}
      </div>
    </>
  );
}

function WeekSkeleton() {
  return (
    <div aria-hidden="true" className="space-y-4 motion-safe:animate-pulse">
      <div className="h-4 w-20 rounded bg-stone-200" />
      <div className="h-8 w-2/3 rounded bg-stone-200" />
      <div className="h-24 rounded bg-stone-100" />
      <div className="h-48 rounded bg-stone-100" />
    </div>
  );
}

function CourseHeader({ course, departmentName }: { course: Course; departmentName: string }) {
  return (
    <div className="border-b border-stone-200 bg-surface-muted">
      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        <nav aria-label="Breadcrumb" className="text-sm text-stone-600">
          <ol className="flex flex-wrap items-center gap-1.5">
            <li>
              <Link href="/" className="hover:text-crimson-700 hover:underline">
                Home
              </Link>
            </li>
            <li aria-hidden="true">/</li>
            <li>
              <Link href="/#departments" className="hover:text-crimson-700 hover:underline">
                {departmentName}
              </Link>
            </li>
            <li aria-hidden="true">/</li>
            <li aria-current="page" className="font-medium text-stone-800">
              {course.code}
            </li>
          </ol>
        </nav>
        <p className="mt-4 text-sm font-semibold text-stone-700">
          <span className="text-crimson-700">{course.code}</span> · {departmentName}
          {course.instructor && <> · {course.instructor}</>}
        </p>
        <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-2">
          <h1 className="text-3xl font-bold tracking-tight text-stone-900 sm:text-4xl">{course.title}</h1>
          <SharingBadge mode={course.sharingMode} size="md" />
        </div>
        <p className="mt-3 max-w-3xl text-stone-700">
          {course.description || (
            <span className="italic text-stone-600">
              Course description will be added from the official syllabus.
            </span>
          )}
        </p>
      </div>
    </div>
  );
}
