"use client";

import Link from "next/link";
import { startTransition, useActionState, useState, type FormEvent } from "react";
import { saveMaterial, type FormState } from "@/app/admin/actions";
import type { MaterialRow, MaterialTypeDb, VisibilityDb } from "@/lib/database.types";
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
  ["public", "Everyone", "Shown on the course page; anyone can open it."],
  [
    "agu_only",
    "AGU students only",
    "Shown as a locked card. The link or file is never sent to visitors until AGU sign-in exists.",
  ],
  ["hidden", "Hidden", "Not shown on the website (draft, or withdrawn by the instructor)."],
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
  hasLab,
  weeks,
  material,
  defaultWeekId,
  currentFile,
  cancelHref,
}: {
  courseSlug: string;
  hasLab: boolean;
  weeks: { id: number; number: number; topic: string }[];
  material?: EditableMaterial;
  defaultWeekId?: number;
  /** The file already attached; href only when it is in the public bucket. */
  currentFile?: { name: string; href: string | null };
  cancelHref: string;
}) {
  const [location, setLocation] = useState<Location>(
    material ? (material.url ? "link" : material.storage_path ? "file" : "none") : "link",
  );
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

  return (
    <form onSubmit={onSubmit} className="space-y-6" noValidate>
      {material && <input type="hidden" name="id" value={material.id} />}
      <input type="hidden" name="new_storage_path" value="" />

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label htmlFor="title" className={labelClass}>
            Title
          </label>
          <input id="title" name="title" required defaultValue={material?.title} className={inputClass} placeholder="e.g. Lecture slides: week 3" />
        </div>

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
            Type
          </label>
          <select id="type" name="type" defaultValue={material?.type ?? "slides"} className={inputClass}>
            {TYPES.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="section" className={labelClass}>
            Section on the course page
          </label>
          <select id="section" name="section" defaultValue={material?.section ?? "instructor"} className={inputClass}>
            <option value="instructor">Instructor materials</option>
            {(hasLab || material?.section === "lab") && <option value="lab">Lab content</option>}
            <option value="oer">External OER resources</option>
          </select>
        </div>

        <div>
          <label htmlFor="source" className={labelClass}>
            Source / author
          </label>
          <input id="source" name="source" required defaultValue={material?.source} className={inputClass} placeholder="e.g. instructor's name, or PhET, CU Boulder" />
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="licence_note" className={labelClass}>
            Licence or permission note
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
            Shown under the material (FR-4). It must match the permission tracking sheet, e.g. &quot;Shared with the
            instructor&apos;s permission (email, 20 Nov 2026)&quot; or &quot;CC BY 4.0&quot;.
          </p>
        </div>
      </div>

      <fieldset>
        <legend className={labelClass}>Who can see it</legend>
        <div className="mt-2 grid gap-2 sm:grid-cols-3">
          {VISIBILITY.map(([value, label, hint]) => (
            <label key={value} className="flex gap-2 rounded-md border border-stone-300 bg-white p-3 has-[:checked]:border-crimson-600 has-[:checked]:bg-crimson-50">
              <input
                type="radio"
                name="visibility"
                value={value}
                defaultChecked={(material?.visibility ?? "public") === value}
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

      <fieldset>
        <legend className={labelClass}>Where is it?</legend>
        <div className="mt-2 flex flex-wrap gap-x-6 gap-y-2 text-sm text-stone-800">
          {(
            [
              ["link", "A link (YouTube, PhET, a website…)"],
              ["file", "A file I upload"],
              ["none", "Not available yet (“coming soon”)"],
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
              YouTube links are embedded as a player on the course page. Upload videos to YouTube (Unlisted is fine)
              rather than here.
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
              PDF, slides, documents or images, up to 50 MB. Public files go to the public storage bucket; AGU-only and
              hidden files to the private one.
            </p>
          </div>
        )}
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
