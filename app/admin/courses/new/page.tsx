import Link from "next/link";
import { Suspense } from "react";
import { createCourse } from "@/app/admin/course-actions";
import { ActionForm } from "@/components/admin/ActionForm";
import { AdminBar, NotAdmin } from "@/components/admin/AdminBar";
import { AdminLoading } from "@/components/admin/AdminLoading";
import { hintClass, inputClass, labelClass, SHARING_CHOICES } from "@/components/admin/ui";
import { requireAdminPage } from "@/lib/admin/auth";

export default function NewCoursePage() {
  return (
    <Suspense fallback={<AdminLoading />}>
      <NewCourse />
    </Suspense>
  );
}

async function NewCourse() {
  const session = await requireAdminPage();
  if (session.status !== "admin") return <NotAdmin email={session.email} />;
  const { data: departments } = await session.db.from("department").select("id, name").order("name");

  return (
    <div className="space-y-6">
      <AdminBar email={session.email} crumbs={[{ label: "New course" }]} />
      <div>
        <h1 className="text-2xl font-bold text-stone-900">New course</h1>
        <p className="mt-1 text-sm text-stone-700">
          The course starts as a <strong>draft</strong> (not on the website). Next you add its weeks and materials,
          then press <strong>Publish course</strong>. Is it in the team spreadsheet already?{" "}
          <Link href="/admin/courses/import" className="font-semibold text-crimson-700 underline">
            Import it from the spreadsheet
          </Link>{" "}
          instead, with all its weeks.
        </p>
      </div>
      <div className="rounded-lg border border-stone-200 bg-white p-5">
        <ActionForm action={createCourse} submitLabel="Create course">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="new-code" className={labelClass}>Course code</label>
              <input
                id="new-code"
                name="code"
                required
                placeholder="MATH 152"
                className={inputClass}
                aria-describedby="new-code-hint"
              />
              <p id="new-code-hint" className={hintClass}>
                Also the web address: MATH 152 becomes /courses/math-152.
              </p>
            </div>
            <div>
              <label htmlFor="new-department" className={labelClass}>Department</label>
              <select id="new-department" name="department_id" required defaultValue="" className={inputClass} aria-describedby="new-department-hint">
                <option value="" disabled>
                  Choose…
                </option>
                {(departments ?? []).map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
              <p id="new-department-hint" className={hintClass}>
                Missing? <Link href="/admin/departments" className="underline">Add a department</Link> first.
              </p>
            </div>
            <div>
              <label htmlFor="new-title" className={labelClass}>Title</label>
              <input id="new-title" name="title" required placeholder="Calculus II" className={inputClass} />
            </div>
            <div>
              <label htmlFor="new-instructor" className={labelClass}>Instructor</label>
              <input id="new-instructor" name="instructor" className={inputClass} />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="new-description" className={labelClass}>Description</label>
              <textarea id="new-description" name="description" rows={4} className={inputClass} aria-describedby="new-description-hint" />
              <p id="new-description-hint" className={hintClass}>
                Copy it from the official syllabus. Can be added later.
              </p>
            </div>
            <fieldset className="sm:col-span-2">
              <legend className={labelClass}>What did the instructor allow us to share?</legend>
              <p className={hintClass}>
                Check the permission tracking sheet. Not sure yet? Choose &quot;Weekly topics only&quot; and change it
                later.
              </p>
              <div className="mt-2 grid gap-2 sm:grid-cols-3">
                {SHARING_CHOICES.map(([value, label, hint]) => (
                  <label
                    key={value}
                    className="flex gap-2 rounded-md border border-stone-300 bg-white p-3 has-[:checked]:border-crimson-600 has-[:checked]:bg-crimson-50"
                  >
                    <input
                      type="radio"
                      name="sharing_mode"
                      value={value}
                      defaultChecked={value === "syllabus_only"}
                      className="mt-1 accent-crimson-600"
                    />
                    <span>
                      <span className="block text-sm font-semibold text-stone-900">{label}</span>
                      <span className="block text-xs text-stone-600">{hint}</span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="flex items-center text-sm text-stone-800">
              <label className="flex items-center gap-2">
                <input type="checkbox" name="has_lab" className="accent-crimson-600" />
                This course has a lab (adds a &quot;Lab content&quot; section)
              </label>
            </div>
          </div>
        </ActionForm>
      </div>
    </div>
  );
}
