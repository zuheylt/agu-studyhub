"use client";

import Link from "next/link";
import { startTransition, useActionState, useState, type FormEvent } from "react";
import { saveMaterial, type FormState } from "@/app/admin/actions";
import type { MaterialRow, MaterialTypeDb, SectionDb, SharingModeDb, VisibilityDb } from "@/lib/database.types";
import { createBrowserSupabase } from "@/lib/supabase/browser";
import { PRIVATE_BUCKET, PUBLIC_BUCKET } from "@/lib/supabase/env";
import { hintClass, inputClass, labelClass, primaryButton, secondaryButton } from "./ui";

const MAX_BYTES = 50 * 1024 * 1024; // Supabase free plan limit per file

const TYPES: [MaterialTypeDb, string][] = [
  ["slides", "Slides"],
  ["video", "Video"],
  ["reading", "Reading / notes / PDF"],
  ["simulation", "Simulation"],
  ["lab_explanation", "Lab explanation"],
  ["oer", "Open educational resource"],
  ["syllabus", "Syllabus"],
  ["other", "Other"],
];

const VISIBILITY: [VisibilityDb, string, string][] = [
  ["public", "Everyone", "Anyone can open it on the course page."],
  [
    "agu_only",
    "AGU students only",
    "Visitors see the title with a lock; students open it after signing in with their @agu.edu.tr email.",
  ],
  ["hidden", "Nobody (hidden)", "Not on the website: a draft, or the instructor withdrew permission."],
];

const SECTION_CHOICES: [SectionDb, string, string][] = [
  ["instructor", "Instructor materials", "the instructor's own slides, recordings, notes"],
  ["lab", "Lab content", "lab explanations and protocols"],
  ["oer", "External resources", "free material from elsewhere: PhET, open textbooks, videos"],
];

type Location = "link" | "file" | "none";

export type EditableMaterial = Pick<
  MaterialRow,
  "id" | "week_id" | "title" | "type" | "section" | "url" | "storage_path" | "source" | "licence_note" | "visibility"
>;

/** File names in Storage: ASCII only, no spaces ("Hafta 3 Sunum.pdf" → "Hafta-3-Sunum.pdf"). */
function safeFileName(name: string): string {
  const dot = name.lastIndexOf(".");
  const base = (dot > 0 ? name.slice(0, dot) : name)
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/ı/g, "i")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80);
  const ext = dot > 0 ? name.slice(dot + 1).toLowerCase().replace(/[^a-z0-9]/g, "") : "";
  return `${base || "file"}${ext ? `.${ext}` : ""}`;
}

export function MaterialForm({
  courseSlug,
  sharingMode,
  instructor,
  hasLab,
  weeks,
  material,
  defaultWeekId,
  currentFile,
  cancelHref,
}: {
  courseSlug: string;
  /** The course's permission: decides the starting "who can see it". */
  sharingMode: SharingModeDb;
  instructor: string;
  hasLab: boolean;
  weeks: { id: number; number: number; topic: string }[];
  material?: EditableMaterial;
  defaultWeekId?: number;
  /** The file already attached; href only when it is in the public bucket. */
  currentFile?: { name: string; href: string | null };
  cancelHref: string;
}) {
  const [location, setLocation] = useState<Location>(
    material ? (material.url ? "link" : material.storage_path ? "file" : "none") : "file",
  );
  const defaultVisibility: VisibilityDb =
    material?.visibility ?? (sharingMode === "full" ? "public" : sharingMode === "agu_only" ? "agu_only" : "hidden");
  const [uploading, setUploading] = useState(false);

  const [state, dispatch, pending] = useActionState(async (prev: FormState, formData: FormData) => {
    const file = formData.get("file");
    formData.delete("file"); // files go to Storage directly, never through the server action
    if (formData.get("location") === "file" && file instanceof File && file.size > 0) {
      if (file.size > MAX_BYTES) {
        return { error: "The file is larger than 50 MB. Put large files (and all videos) on YouTube or OneDrive and add a link instead." };
      }
      const weekNumber = weeks.find((w) => String(w.id) === formData.get("week_id"))?.number ?? 0;
      const bucket = formData.get("visibility") === "public" ? PUBLIC_BUCKET : PRIVATE_BUCKET;
      const path = `${courseSlug}/week-${weekNumber}/${Date.now()}-${safeFileName(file.name)}`;
      setUploading(true);
      const { error } = await createBrowserSupabase()
        .storage.from(bucket)
        .upload(path, file, { contentType: file.type || undefined, upsert: false });
      setUploading(false);
      if (error) return { error: `Upload failed: ${error.message}` };
      formData.set("new_storage_path", path);
    }
    return saveMaterial(prev, formData);
  }, null);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    // Submitting this way keeps the typed values if the server reports an error.
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(() => dispatch(formData));
  }

  const busy = pending || uploading;
  const sections = SECTION_CHOICES.filter(([value]) => value !== "lab" || hasLab || material?.section === "lab");

  return (
    <form onSubmit={onSubmit} className="space-y-6" noValidate>
      {material && <input type="hidden" name="id" value={material.id} />}
      <input type="hidden" name="new_storage_path" value="" />

      {sharingMode === "syllabus_only" && (
        <p className="rounded-md bg-amber-50 p-3 text-sm text-amber-950 ring-1 ring-amber-300">
          This course is set to <strong>weekly topics only</strong>, so the website shows no materials at all. You can
          still add materials here; they appear once the instructor allows it (course details).
        </p>
      )}

      <fieldset className="space-y-4">
        <legend className="text-base font-bold text-stone-900">1. What is it?</legend>
        <div>
          <label htmlFor="title" className={labelClass}>
            Title (shown to students)
          </label>
          <input id="title" name="title" required defaultValue={material?.title} className={inputClass} placeholder="e.g. Lecture slides: week 3" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="week_id" className={labelClass}>
              Week
            </label>
            <select id="week_id" name="week_id" defaultValue={material?.week_id ?? defaultWeekId} className={inputClass}>
              {weeks.map((w) => (
                <option key={w.id} value={w.id}>
                  Week {w.number}: {w.topic.length > 50 ? `${w.topic.slice(0, 50)}…` : w.topic}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="type" className={labelClass}>
              Kind of material
            </label>
            <select id="type" name="type" defaultValue={material?.type ?? "slides"} className={inputClass}>
              {TYPES.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div>
          <label htmlFor="section" className={labelClass}>
            Where on the course page
          </label>
          <select
            id="section"
            name="section"
            defaultValue={material?.section ?? "instructor"}
            className={inputClass}
            aria-describedby="section-hint"
          >
            {sections.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
          <ul id="section-hint" className={`${hintClass} space-y-0.5`}>
            {sections.map(([value, label, hint]) => (
              <li key={value}>
                <strong className="font-semibold">{label}:</strong> {hint}
              </li>
            ))}
          </ul>
        </div>
      </fieldset>

      <fieldset className="border-t border-stone-200 pt-5">
        <legend className="text-base font-bold text-stone-900">2. The file or link</legend>
        <div className="mt-3 flex flex-wrap gap-x-6 gap-y-2 text-sm text-stone-800">
          {(
            [
              ["file", "Upload a file (PDF, slides…)"],
              ["link", "A link (YouTube, PhET, a website…)"],
              ["none", "Not ready yet (shows “coming soon”)"],
            ] as [Location, string][]
          ).map(([value, label]) => (
            <label key={value} className="flex items-center gap-2">
              <input
                type="radio"
                name="location"
                value={value}
                checked={location === value}
                onChange={() => setLocation(value)}
                className="accent-crimson-600"
              />
              {label}
            </label>
          ))}
        </div>

        {location === "link" && (
          <div className="mt-3">
            <label htmlFor="url" className={labelClass}>
              Link
            </label>
            <input
              id="url"
              name="url"
              type="url"
              inputMode="url"
              defaultValue={material?.url ?? ""}
              className={inputClass}
              placeholder="https://www.youtube.com/watch?v=…"
              aria-describedby="url-hint"
            />
            <p id="url-hint" className={hintClass}>
              Copy it from the browser&apos;s address bar. YouTube videos play right on the course page. Put lecture
              videos on YouTube (&quot;Unlisted&quot; is fine) and paste the link here.
            </p>
          </div>
        )}
        {location !== "link" && <input type="hidden" name="url" value="" />}

        {location === "file" && (
          <div className="mt-3">
            {currentFile && (
              <p className="mb-2 text-sm text-stone-700">
                Current file:{" "}
                {currentFile.href ? (
                  <a href={currentFile.href} className="font-medium text-crimson-700 underline" target="_blank" rel="noreferrer">
                    {currentFile.name}
                  </a>
                ) : (
                  <span className="font-medium">{currentFile.name} (stored privately)</span>
                )}
                . Choose a new file only to replace it.
              </p>
            )}
            <label htmlFor="file" className={labelClass}>
              {currentFile ? "Replace with" : "File"}
            </label>
            <input
              id="file"
              name="file"
              type="file"
              accept=".pdf,.ppt,.pptx,.doc,.docx,.xls,.xlsx,.odp,.odt,.png,.jpg,.jpeg,.zip,.txt"
              className="mt-1 block w-full text-sm text-stone-800 file:mr-3 file:rounded-md file:border file:border-stone-300 file:bg-white file:px-3 file:py-2 file:text-sm file:font-semibold"
              aria-describedby="file-hint"
            />
            <p id="file-hint" className={hintClass}>
              PDF, PowerPoint, Word or images, up to 50 MB. Videos are too large: use a YouTube link instead.
            </p>
          </div>
        )}
      </fieldset>

      <fieldset className="border-t border-stone-200 pt-5">
        <legend className="text-base font-bold text-stone-900">3. Who can see it?</legend>
        {!material && sharingMode === "agu_only" && (
          <p className={hintClass}>
            This course&apos;s files are for AGU students only, so that is selected. Free public material (YouTube,
            PhET…) can be for everyone.
          </p>
        )}
        <div className="mt-3 grid gap-2 sm:grid-cols-3">
          {VISIBILITY.map(([value, label, hint]) => (
            <label key={value} className="flex gap-2 rounded-md border border-stone-300 bg-white p-3 has-[:checked]:border-crimson-600 has-[:checked]:bg-crimson-50">
              <input
                type="radio"
                name="visibility"
                value={value}
                defaultChecked={defaultVisibility === value}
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

      <fieldset className="space-y-4 border-t border-stone-200 pt-5">
        <legend className="text-base font-bold text-stone-900">4. Where it comes from</legend>
        <p className="text-sm text-stone-700">
          Both are shown under the material on the website. Nothing may be published without them.
        </p>
        <div>
          <label htmlFor="source" className={labelClass}>
            Made by
          </label>
          <input
            id="source"
            name="source"
            required
            defaultValue={material?.source}
            className={inputClass}
            placeholder={instructor ? `e.g. ${instructor}, or PhET Interactive Simulations` : "e.g. the instructor's name, or PhET Interactive Simulations"}
          />
        </div>
        <div>
          <label htmlFor="licence_note" className={labelClass}>
            Permission
          </label>
          <input
            id="licence_note"
            name="licence_note"
            required
            defaultValue={material?.licence_note}
            className={inputClass}
            aria-describedby="licence-hint"
            placeholder="e.g. Shared with the instructor's permission"
          />
          <p id="licence-hint" className={hintClass}>
            Why we may share it, as written in the permission tracking sheet: &quot;Shared with the instructor&apos;s
            permission (email, 20 Nov 2026)&quot;, or the licence of free material, e.g. &quot;CC BY 4.0&quot;.
          </p>
        </div>
      </fieldset>

      <div className="flex flex-wrap items-center gap-3 border-t border-stone-200 pt-5">
        <button type="submit" className={primaryButton} disabled={busy}>
          {uploading ? "Uploading…" : pending ? "Saving…" : material ? "Save changes" : "Add material"}
        </button>
        <Link href={cancelHref} className={secondaryButton}>
          Cancel
        </Link>
        {state?.error && (
          <p role="alert" className="text-sm font-medium text-crimson-800">
            {state.error}
          </p>
        )}
      </div>
    </form>
  );
}
