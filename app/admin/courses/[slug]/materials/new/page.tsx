import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AdminBar, NotAdmin } from "@/components/admin/AdminBar";
import { AdminLoading } from "@/components/admin/AdminLoading";
import { MaterialForm } from "@/components/admin/MaterialForm";
import { requireAdminPage } from "@/lib/admin/auth";

export default function NewMaterialPage(props: PageProps<"/admin/courses/[slug]/materials/new">) {
  return (
    <Suspense fallback={<AdminLoading />}>
      <NewMaterial params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}

async function NewMaterial({
  params,
  searchParams,
}: {
  params: PageProps<"/admin/courses/[slug]/materials/new">["params"];
  searchParams: PageProps<"/admin/courses/[slug]/materials/new">["searchParams"];
}) {
  const session = await requireAdminPage();
  if (session.status !== "admin") return <NotAdmin email={session.email} />;
  const [{ slug }, query] = await Promise.all([params, searchParams]);

  const { data: course } = await session.db
    .from("course")
    .select("code, slug, has_lab, sharing_mode, instructor, week(id, week_number, topic)")
    .eq("slug", slug)
    .maybeSingle();
  if (!course) notFound();
  const weeks = course.week
    .map((w) => ({ id: w.id, number: w.week_number, topic: w.topic }))
    .sort((a, b) => a.number - b.number);
  const weekId = Number(query.week);
  const defaultWeek = weeks.find((w) => w.id === weekId) ?? weeks[0];

  return (
    <div className="space-y-6">
      <AdminBar
        email={session.email}
        crumbs={[{ href: `/admin/courses/${course.slug}`, label: course.code }, { label: "Add material" }]}
      />
      <h1 className="text-2xl font-bold text-stone-900">Add material to {course.code}</h1>
      {weeks.length === 0 ? (
        <p className="text-stone-700">
          Add a week to this course first (at the bottom of the{" "}
          <Link href={`/admin/courses/${course.slug}`} className="text-crimson-700 underline">course page</Link>).
        </p>
      ) : (
        <div className="rounded-lg border border-stone-200 bg-white p-5">
          <MaterialForm
            courseSlug={course.slug}
            sharingMode={course.sharing_mode}
            instructor={course.instructor}
            hasLab={course.has_lab}
            weeks={weeks}
            defaultWeekId={defaultWeek.id}
            cancelHref={`/admin/courses/${course.slug}#week-${defaultWeek.number}`}
          />
        </div>
      )}
    </div>
  );
}
