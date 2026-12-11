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
        <ol className="mt-2 max-w-3xl list-decimal space-y-1 pl-5 text-sm text-stone-700">
          <li>Choose the team spreadsheet (AGU_StudyHub_Syllabus_Template.xlsx) and press <strong>Check the file</strong>. Nothing is saved yet.</li>
          <li>Look at the list: each course with its weeks and materials. Problems are shown with the tab and row of the spreadsheet to fix.</li>
          <li>Tick the courses you want and press <strong>Create</strong>. They are created as drafts, so you can check them before publishing.</li>
        </ol>
        <p className="mt-2 max-w-3xl text-sm text-stone-700">
          Courses that are already on the website are never changed by an import; edit them in the panel instead.
        </p>
      </div>
      <ImportForm />
    </div>
  );
}
