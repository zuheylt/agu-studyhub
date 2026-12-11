import { Suspense } from "react";
import { createDepartment, deleteDepartment, updateDepartment } from "@/app/admin/course-actions";
import { ActionForm } from "@/components/admin/ActionForm";
import { AdminBar, NotAdmin } from "@/components/admin/AdminBar";
import { AdminLoading } from "@/components/admin/AdminLoading";
import { ConfirmButton } from "@/components/admin/ConfirmButton";
import { hintClass, inputClass, labelClass } from "@/components/admin/ui";
import { requireAdminPage } from "@/lib/admin/auth";

export default function DepartmentsPage(props: PageProps<"/admin/departments">) {
  return (
    <Suspense fallback={<AdminLoading />}>
      <Departments searchParams={props.searchParams} />
    </Suspense>
  );
}

async function Departments({ searchParams }: { searchParams: PageProps<"/admin/departments">["searchParams"] }) {
  const session = await requireAdminPage();
  if (session.status !== "admin") return <NotAdmin email={session.email} />;
  const [query, { data: departments, error }] = await Promise.all([
    searchParams,
    session.db.from("department").select("id, slug, name, aliases, course(code)").order("name"),
  ]);
  if (error) throw new Error(error.message);

  return (
    <div className="space-y-6">
      <AdminBar email={session.email} crumbs={[{ label: "Departments" }]} />
      <div>
        <h1 className="text-2xl font-bold text-stone-900">Departments</h1>
        <p className="mt-1 max-w-3xl text-sm text-stone-700">
          The website groups courses by department. Other names are the spellings the spreadsheet may use for the
          same department (for example <em>Common Core</em> for <em>Common Core Courses</em>), so the import finds it.
        </p>
      </div>
      {query.added === "1" && (
        <p role="status" className="rounded-md bg-emerald-50 p-3 text-sm text-emerald-900 ring-1 ring-emerald-200">
          Department added.
        </p>
      )}

      <ul className="space-y-3">
        {departments.map((d) => (
          <li key={d.id} className="rounded-lg border border-stone-200 bg-white p-4">
            <ActionForm action={updateDepartment.bind(null, d.id)} submitLabel="Save">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor={`dept-name-${d.id}`} className={labelClass}>Name</label>
                  <input id={`dept-name-${d.id}`} name="name" required defaultValue={d.name} className={inputClass} />
                </div>
                <div>
                  <label htmlFor={`dept-aliases-${d.id}`} className={labelClass}>Other names</label>
                  <input
                    id={`dept-aliases-${d.id}`}
                    name="aliases"
                    defaultValue={d.aliases.join(", ")}
                    className={inputClass}
                    aria-describedby={`dept-aliases-hint-${d.id}`}
                  />
                  <p id={`dept-aliases-hint-${d.id}`} className={hintClass}>
                    Separated by commas.
                  </p>
                </div>
              </div>
              <p className="mt-2 text-sm text-stone-700">
                {d.course.length === 0
                  ? "No courses yet."
                  : `Courses: ${d.course
                      .map((c) => c.code)
                      .sort()
                      .join(", ")}`}
              </p>
            </ActionForm>
            {d.course.length === 0 && (
              <form action={deleteDepartment.bind(null, d.id)} className="mt-3 border-t border-stone-100 pt-3">
                <ConfirmButton label={`Delete ${d.name}`} question={`Delete the department “${d.name}”?`} />
              </form>
            )}
          </li>
        ))}
      </ul>

      <div className="rounded-lg border border-dashed border-stone-300 bg-white p-4">
        <h2 className="font-semibold text-stone-900">Add a department</h2>
        <ActionForm action={createDepartment} submitLabel="Add department" className="mt-3">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="new-dept-name" className={labelClass}>Name</label>
              <input id="new-dept-name" name="name" required placeholder="Electrical and Electronics Engineering" className={inputClass} />
            </div>
            <div>
              <label htmlFor="new-dept-aliases" className={labelClass}>Other names</label>
              <input
                id="new-dept-aliases"
                name="aliases"
                placeholder="EEE, Electrical Engineering"
                className={inputClass}
                aria-describedby="new-dept-aliases-hint"
              />
              <p id="new-dept-aliases-hint" className={hintClass}>
                Optional, separated by commas.
              </p>
            </div>
          </div>
        </ActionForm>
      </div>
    </div>
  );
}
