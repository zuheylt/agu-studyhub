import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AdminBar, NotAdmin } from "@/components/admin/AdminBar";
import { AdminLoading } from "@/components/admin/AdminLoading";
import { MaterialForm } from "@/components/admin/MaterialForm";
import { requireAdminPage } from "@/lib/admin/auth";
import { fileNameOf } from "@/lib/admin/storage";
import type { SharingModeDb } from "@/lib/database.types";
import { publicFileUrl } from "@/lib/supabase/env";

export default function EditMaterialPage(props: PageProps<"/admin/materials/[id]">) {
  return (
    <Suspense fallback={<AdminLoading />}>
      <EditMaterial params={props.params} />
    </Suspense>
  );
}

async function EditMaterial({ params }: { params: PageProps<"/admin/materials/[id]">["params"] }) {
  const session = await requireAdminPage();
  if (session.status !== "admin") return <NotAdmin email={session.email} />;
  const { id } = await params;
  if (!/^\d+$/.test(id)) notFound();

  const { data: material } = await session.db
    .from("material")
    .select(
      "id, week_id, title, type, section, url, storage_path, source, licence_note, visibility, deleted_at, week(week_number, course(code, slug, has_lab, sharing_mode, instructor, week(id, week_number, topic)))",
    )
    .eq("id", Number(id))
    .maybeSingle();
  if (!material) notFound();

  const week = material.week as unknown as {
    week_number: number;
    course: {
      code: string;
      slug: string;
      has_lab: boolean;
      sharing_mode: SharingModeDb;
      instructor: string;
      week: { id: number; week_number: number; topic: string }[];
    };
  };
  const course = week.course;
  const weeks = course.week
    .map((w) => ({ id: w.id, number: w.week_number, topic: w.topic }))
    .sort((a, b) => a.number - b.number);
  const backHref = `/admin/courses/${course.slug}#material-${material.id}`;

  if (material.deleted_at) {
    return (
      <div className="space-y-6">
        <AdminBar email={session.email} crumbs={[{ href: `/admin/courses/${course.slug}`, label: course.code }, { label: "Edit material" }]} />
        <p className="rounded-md bg-stone-100 p-4 text-stone-900">
          “{material.title}” was deleted. To change it, restore it first under{" "}
          <Link href={`/admin/courses/${course.slug}#recently-deleted`} className="text-crimson-700 underline">
            Recently deleted
          </Link>
          .
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <AdminBar
        email={session.email}
        crumbs={[{ href: backHref, label: course.code }, { label: "Edit material" }]}
      />
      <h1 className="text-2xl font-bold text-stone-900">Edit “{material.title}”</h1>
      <div className="rounded-lg border border-stone-200 bg-white p-5">
        <MaterialForm
          courseSlug={course.slug}
          sharingMode={course.sharing_mode}
          instructor={course.instructor}
          hasLab={course.has_lab}
          weeks={weeks}
          material={material}
          currentFile={
            material.storage_path
              ? {
                  name: fileNameOf(material.storage_path),
                  href: material.visibility === "public" ? publicFileUrl(material.storage_path) : null,
                }
              : undefined
          }
          cancelHref={backHref}
        />
      </div>
    </div>
  );
}
