import { getCourseSummaries } from "@/lib/data";

export default function Home() {
  const courses = getCourseSummaries();
  return (
    <main className="mx-auto max-w-3xl px-6 py-24">
      <h1 className="text-3xl font-semibold">AGU StudyHub</h1>
      <p className="mt-4 text-gray-600">Data loaded: the homepage is built in the next step.</p>
      <ul className="mt-6 list-disc pl-6">
        {courses.map((c) => (
          <li key={c.slug}>
            {c.code}: {c.title} ({c.departmentName}, {c.weekCount} weeks, {c.sharingMode})
          </li>
        ))}
      </ul>
    </main>
  );
}
