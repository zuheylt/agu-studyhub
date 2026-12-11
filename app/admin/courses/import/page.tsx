import { Suspense } from "react";
import { AdminBar, NotAdmin } from "@/components/admin/AdminBar";
import { AdminLoading } from "@/components/admin/AdminLoading";
import { ImportForm } from "@/components/admin/ImportForm";
import { requireAdminPage } from "@/lib/admin/auth";

export default function ImportCoursesPage() {
  return (
    <Suspense fallback={<AdminLoading />}>
      <ImportCourses />
    </Suspense>
  );
}

async function ImportCourses() {
  const session = await requireAdminPage();
  if (session.status !== "admin") return <NotAdmin email={session.email} />;
  return (
    <div className="space-y-6">
      <AdminBar email={session.email} crumbs={[{ label: "Import from spreadsheet" }]} />
      <div>
        <h1 className="text-2xl font-bold text-stone-900">Import courses from the spreadsheet</h1>
        <p className="mt-1 max-w-3xl text-sm text-stone-700">
          Upload the team spreadsheet. Each course in its Course Overview sheet is created with its weeks from the
          Weekly Syllabus, the materials the instructor&apos;s permission allows, and the published rows of the
          Resource Inventory. The same checks run as for <code>npm run import:syllabus</code>. Courses that are already
          on the site are never changed.
        </p>
      </div>
      <ImportForm />
    </div>
  );
}
