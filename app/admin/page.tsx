import Link from "next/link";
import { Suspense } from "react";
import { AdminBar, NotAdmin } from "@/components/admin/AdminBar";
import { AdminLoading } from "@/components/admin/AdminLoading";
import { SharingBadge } from "@/components/SharingBadge";
import { secondaryButton } from "@/components/admin/ui";
import { requireAdminPage } from "@/lib/admin/auth";
import { fromDbEnum } from "@/lib/db-enums";

export default function AdminHomePage(props: PageProps<"/admin">) {
  return (
    <Suspense fallback={<AdminLoading />}>
      <AdminHome searchParams={props.searchParams} />
    </Suspense>
  );
}

const dateFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Europe/Istanbul",
});

async function AdminHome({ searchParams }: { searchParams: PageProps<"/admin">["searchParams"] }) {
  const session = await requireAdminPage();
  if (session.status !== "admin") return <NotAdmin email={session.email} />;
  const { db } = session;
  const { deleted } = await searchParams;

  const [courses, log] = await Promise.all([
    db
      .from("course")
      .select("id, code, slug, title, sharing_mode, published, week(id, material(id, visibility))")
      .order("code"),
    db.from("change_log").select("id, at, user_email, action, entity, label").order("at", { ascending: false }).limit(20),
  ]);
  if (courses.error) throw new Error(courses.error.message);

  return (
    <div className="space-y-8">
      <AdminBar email={session.email} />

      <section aria-labelledby="courses-heading">
        <h1 id="courses-heading" className="text-2xl font-bold text-stone-900">
          Courses
        </h1>
        <p className="mt-1 text-sm text-stone-700">
          Choose a course to edit its description, weekly topics and materials. Changes appear on the website
          immediately.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Link href="/admin/courses/new" className={secondaryButton}>
            + New course
          </Link>
          <Link href="/admin/courses/import" className={secondaryButton}>
            Import from spreadsheet
          </Link>
          <Link href="/admin/departments" className={secondaryButton}>
            Departments
          </Link>
        </div>
        {typeof deleted === "string" && (
          <p role="status" className="mt-3 rounded-md bg-emerald-50 p-3 text-sm text-emerald-900 ring-1 ring-emerald-200">
            {deleted} was deleted.
          </p>
        )}
        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
          {courses.data.map((c) => {
            const materials = c.week.flatMap((w) => w.material);
            const count = (v: string) => materials.filter((m) => m.visibility === v).length;
            return (
              <li key={c.id}>
                <Link
                  href={`/admin/courses/${c.slug}`}
                  className="block rounded-lg border border-stone-200 bg-white p-4 hover:border-crimson-600"
                >
                  <span className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-crimson-700">{c.code}</span>
                    <SharingBadge mode={fromDbEnum(c.sharing_mode)} />
                  </span>
                  <span className="mt-1 block font-semibold text-stone-900">{c.title}</span>
                  <span className="mt-2 block text-sm text-stone-700">
                    {c.week.length} weeks · {materials.length} materials ({count("public")} public,{" "}
                    {count("agu_only")} AGU only, {count("hidden")} hidden)
                    {!c.published && <strong className="ml-1 text-crimson-800">· not published</strong>}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-labelledby="log-heading">
        <h2 id="log-heading" className="text-xl font-bold text-stone-900">
          Recent changes
        </h2>
        {log.data && log.data.length > 0 ? (
          <div
            // Scrolls sideways on phones; focusable so keyboard users can scroll it too.
            tabIndex={0}
            role="region"
            aria-labelledby="log-heading"
            className="mt-3 overflow-x-auto rounded-lg border border-stone-200 bg-white"
          >
            <table className="w-full text-left text-sm">
              <thead className="border-b border-stone-200 bg-stone-50 text-stone-700">
                <tr>
                  <th scope="col" className="px-4 py-2 font-semibold">When</th>
                  <th scope="col" className="px-4 py-2 font-semibold">Who</th>
                  <th scope="col" className="px-4 py-2 font-semibold">What</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {log.data.map((entry) => (
                  <tr key={entry.id}>
                    <td className="whitespace-nowrap px-4 py-2 text-stone-700">{dateFormat.format(new Date(entry.at))}</td>
                    <td className="px-4 py-2 text-stone-700">{entry.user_email}</td>
                    <td className="px-4 py-2 text-stone-900">
                      <span className="font-medium">
                        {entry.action === "insert" ? "Added" : entry.action === "delete" ? "Deleted" : "Changed"} {entry.entity}
                      </span>{" "}
                      {entry.label}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="mt-2 text-sm text-stone-700">No changes yet.</p>
        )}
      </section>
    </div>
  );
}
