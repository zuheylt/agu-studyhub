import Link from "next/link";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { getCourseSummaries } from "@/lib/data";

/** 404 for unknown courses (notFound() in /courses/[slug]) and any unknown URL. */
export default async function NotFound() {
  const courses = await getCourseSummaries();
  return (
    <>
      <Header showSearch />
      <main id="main" className="flex-1">
        <div className="mx-auto max-w-2xl px-4 py-16 text-center sm:px-6">
          <p className="text-sm font-bold uppercase tracking-wider text-crimson-700">404</p>
          <h1 className="mt-2 text-3xl font-bold text-stone-900">We couldn&apos;t find that page</h1>
          <p className="mt-3 text-stone-700">
            The course may not be on AGU StudyHub yet, or the link may be mistyped. These courses
            are available:
          </p>
          <ul className="mt-6 grid gap-2 text-left sm:grid-cols-2">
            {courses.map((c) => (
              <li key={c.slug}>
                <Link
                  href={`/courses/${c.slug}`}
                  className="flex gap-3 rounded-md border border-stone-300 px-4 py-3 hover:border-crimson-600"
                >
                  <span className="w-20 shrink-0 font-semibold text-crimson-700">{c.code}</span>
                  <span className="text-stone-800">{c.title}</span>
                </Link>
              </li>
            ))}
          </ul>
          <Link
            href="/"
            className="mt-8 inline-block rounded-md bg-crimson-600 px-5 py-2.5 font-semibold text-white hover:bg-crimson-700"
          >
            Back to the homepage
          </Link>
        </div>
      </main>
      <Footer />
    </>
  );
}
