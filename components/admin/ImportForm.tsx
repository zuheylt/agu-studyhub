"use client";

import Link from "next/link";
import { useRef, useState, useTransition } from "react";
import {
  previewImport,
  runImport,
  type ImportOutcome,
  type ImportPreview,
  type ImportPreviewCourse,
} from "@/app/admin/course-actions";
import { SharingBadge } from "@/components/SharingBadge";
import { hintClass, labelClass, primaryButton, secondaryButton } from "./ui";

const MAX_BYTES = 900 * 1024; // same as lib/import/workbook.ts

function canCreate(c: ImportPreviewCourse) {
  return c.errors.length === 0 && !c.existing;
}

/**
 * Import from the team spreadsheet, in two steps: "Check the file" shows what
 * would be created (nothing is saved), "Create" saves the chosen courses. The
 * server reads and checks the file again in the second step.
 */
export function ImportForm() {
  const fileInput = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [chosen, setChosen] = useState<Set<string>>(new Set());
  const [outcome, setOutcome] = useState<ImportOutcome | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  // Read from the input itself, not from state: a file chosen before the page
  // finished loading never fired our onChange.
  const selectedFiles = () => Array.from(fileInput.current?.files ?? []);

  function formDataWithFiles() {
    const fd = new FormData();
    for (const f of selectedFiles()) fd.append("files", f);
    return fd;
  }

  function check() {
    setError(null);
    setOutcome(null);
    setPreview(null);
    const files = selectedFiles();
    if (files.length === 0) return setError("Choose the spreadsheet (.xlsx) or its CSV files first.");
    if (files.reduce((n, f) => n + f.size, 0) > MAX_BYTES) {
      return setError("The files are too large (900 KB at most). Remove pictures from the workbook, or upload CSV files.");
    }
    startTransition(async () => {
      try {
        const result = await previewImport(formDataWithFiles());
        if (result.error) return setError(result.error);
        setPreview(result);
        setChosen(new Set((result.courses ?? []).filter(canCreate).map((c) => c.code)));
      } catch {
        setError("The file could not be checked. Try again.");
      }
    });
  }

  function create(published: boolean) {
    setError(null);
    const fd = formDataWithFiles();
    for (const code of chosen) fd.append("codes", code);
    if (published) fd.set("published", "on");
    startTransition(async () => {
      try {
        const result = await runImport(fd);
        if (result.error) return setError(result.error);
        setOutcome(result);
        setPreview(null);
      } catch {
        setError("The courses could not be created. Try again.");
      }
    });
  }

  function reset() {
    setPreview(null);
    setOutcome(null);
    setError(null);
    if (fileInput.current) fileInput.current.value = "";
  }

  if (outcome) {
    return (
      <div className="space-y-4">
        {outcome.created && outcome.created.length > 0 && (
          <div role="status" className="rounded-md bg-emerald-50 p-4 text-sm text-emerald-900 ring-1 ring-emerald-200">
            <p className="font-semibold">
              Created {outcome.created.length} {outcome.created.length === 1 ? "course" : "courses"}:
            </p>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              {outcome.created.map((c) => (
                <li key={c.code}>
                  <Link href={`/admin/courses/${c.slug}`} className="font-semibold underline">
                    {c.code} {c.title}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
        {outcome.failed && outcome.failed.length > 0 && (
          <div role="alert" className="rounded-md bg-crimson-50 p-4 text-sm text-crimson-900 ring-1 ring-crimson-200">
            <p className="font-semibold">Not created:</p>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              {outcome.failed.map((f) => (
                <li key={f.code}>
                  {f.code}: {f.error}
                </li>
              ))}
            </ul>
          </div>
        )}
        <button type="button" onClick={reset} className={secondaryButton}>
          Import another file
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="rounded-lg border border-stone-200 bg-white p-5">
        <label htmlFor="import-files" className={labelClass}>
          Spreadsheet
        </label>
        <input
          ref={fileInput}
          id="import-files"
          type="file"
          multiple
          accept=".xlsx,.csv"
          onChange={() => {
            setPreview(null);
            setError(null);
          }}
          aria-describedby="import-files-hint"
          className="mt-1 block w-full text-sm text-stone-800 file:mr-3 file:rounded-md file:border file:border-stone-300 file:bg-white file:px-3 file:py-1.5 file:text-sm file:font-semibold file:text-stone-800 hover:file:border-crimson-600"
        />
        <p id="import-files-hint" className={hintClass}>
          The .xlsx workbook. (CSV also works: save the Course Overview and Weekly Syllabus tabs as CSV and choose both
          files.)
        </p>
        <button type="button" onClick={check} disabled={pending} className={`${primaryButton} mt-4`}>
          {pending && !preview ? "Checking…" : "Check the file"}
        </button>
        {error && (
          <p role="alert" className="mt-3 text-sm font-medium text-crimson-800">
            {error}
          </p>
        )}
      </div>

      {preview && <PreviewList preview={preview} chosen={chosen} setChosen={setChosen} pending={pending} onCreate={create} />}
    </div>
  );
}

function PreviewList({
  preview,
  chosen,
  setChosen,
  pending,
  onCreate,
}: {
  preview: ImportPreview;
  chosen: Set<string>;
  setChosen: (s: Set<string>) => void;
  pending: boolean;
  onCreate: (published: boolean) => void;
}) {
  const [published, setPublished] = useState(false);
  const courses = preview.courses ?? [];
  const toggle = (code: string, on: boolean) => {
    const next = new Set(chosen);
    if (on) next.add(code);
    else next.delete(code);
    setChosen(next);
  };

  return (
    <section aria-labelledby="preview-heading" className="space-y-4">
      <div>
        <h2 id="preview-heading" className="text-lg font-bold text-stone-900">
          What the file contains
        </h2>
        <p className="mt-1 text-sm text-stone-700">
          {summary(courses)} Nothing is saved yet.
        </p>
        <p className="mt-1 text-xs text-stone-600">
          Read from: {preview.sheets?.join(", ")}.
          {preview.placeholders ? ` Skipped ${preview.placeholders} empty template rows.` : ""}
        </p>
      </div>

      {preview.general && (preview.general.errors.length > 0 || preview.general.warnings.length > 0) && (
        <ProblemList errors={preview.general.errors} warnings={preview.general.warnings} />
      )}

      {courses.length === 0 ? (
        <p className="text-sm text-stone-700">No courses found in the Course Overview sheet.</p>
      ) : (
        <fieldset>
          <legend className="sr-only">Courses to create</legend>
          <ul className="space-y-3">
            {courses.map((c) => {
              const ok = canCreate(c);
              const id = `import-${c.code.replace(/\s/g, "-")}`;
              return (
                <li
                  key={c.code}
                  className={`rounded-lg border bg-white p-4 ${c.errors.length ? "border-crimson-300" : "border-stone-200"}`}
                >
                  <div className="flex items-start gap-3">
                    <input
                      id={id}
                      type="checkbox"
                      checked={ok && chosen.has(c.code)}
                      disabled={!ok}
                      onChange={(e) => toggle(c.code, e.target.checked)}
                      className="mt-1 size-4 accent-crimson-600"
                    />
                    <div className="min-w-0 flex-1">
                      <label htmlFor={id} className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-crimson-700">{c.code}</span>
                        <span className="font-semibold text-stone-900">{c.title}</span>
                        <SharingBadge mode={c.sharingMode} />
                      </label>
                      <p className="mt-1 text-sm text-stone-700">
                        {c.department} · {c.weeks} {c.weeks === 1 ? "week" : "weeks"} ·{" "}
                        {c.materials.public + c.materials.aguOnly + c.materials.hidden} materials ({c.materials.public}{" "}
                        public, {c.materials.aguOnly} AGU only
                        {c.materials.hidden ? `, ${c.materials.hidden} hidden` : ""}){c.hasLab ? " · has a lab" : ""}
                      </p>
                      {c.existing && (
                        <p className="mt-1 text-sm font-medium text-stone-800">
                          Already on the website, so it is skipped.{" "}
                          <Link href={`/admin/courses/${c.existing}`} className="text-crimson-700 underline">
                            Edit {c.code}
                          </Link>
                          , or delete it there first to import it again.
                        </p>
                      )}
                      {!c.existing && (c.errors.length > 0 || c.warnings.length > 0) && (
                        <ProblemList errors={c.errors} warnings={c.warnings} creatable={ok} />
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </fieldset>
      )}

      {courses.some(canCreate) && (
        <div className="rounded-lg border border-stone-200 bg-white p-4">
          <label className="flex items-center gap-2 text-sm text-stone-800">
            <input
              type="checkbox"
              checked={published}
              onChange={(e) => setPublished(e.target.checked)}
              className="accent-crimson-600"
            />
            Publish them on the website straight away
          </label>
          <p className={hintClass}>
            Leave this off to check each course first; then press Publish course on its page.
          </p>
          <button
            type="button"
            disabled={pending || chosen.size === 0}
            onClick={() => onCreate(published)}
            className={`${primaryButton} mt-3`}
          >
            {pending ? "Creating…" : `Create ${chosen.size} ${chosen.size === 1 ? "course" : "courses"}`}
          </button>
        </div>
      )}
    </section>
  );
}

function ProblemList({
  errors,
  warnings,
  creatable = false,
}: {
  errors: string[];
  warnings: string[];
  /** Adds "(the course can still be created)" to the notes. */
  creatable?: boolean;
}) {
  return (
    <div className="mt-2 space-y-2 text-sm">
      {errors.length > 0 && (
        <div className="rounded-md bg-crimson-50 p-3 text-crimson-900 ring-1 ring-crimson-200">
          <p className="font-semibold">
            Cannot be created yet. Fix {errors.length === 1 ? "this" : "these"} in the spreadsheet, save it, and check
            the file again:
          </p>
          <ul className="mt-1 list-disc space-y-0.5 pl-5">
            {errors.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        </div>
      )}
      {warnings.length > 0 && (
        <details className="rounded-md bg-amber-50 p-3 text-amber-950 ring-1 ring-amber-200">
          <summary className="cursor-pointer font-semibold">
            {warnings.length} {warnings.length === 1 ? "note" : "notes"}
            {creatable && " (the course can still be created)"}
          </summary>
          <ul className="mt-1 list-disc space-y-0.5 pl-5">
            {warnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

/** "2 courses can be created, 1 needs fixing in the spreadsheet, 5 are already on the website." */
function summary(courses: ImportPreviewCourse[]): string {
  const ready = courses.filter(canCreate).length;
  const broken = courses.filter((c) => !c.existing && c.errors.length > 0).length;
  const existing = courses.filter((c) => c.existing).length;
  const parts = [
    `${ready} ${ready === 1 ? "course can" : "courses can"} be created`,
    broken ? `${broken} ${broken === 1 ? "needs" : "need"} fixing in the spreadsheet` : "",
    existing ? `${existing} ${existing === 1 ? "is" : "are"} already on the website` : "",
  ].filter(Boolean);
  return `${parts.join(", ")}.`;
}
