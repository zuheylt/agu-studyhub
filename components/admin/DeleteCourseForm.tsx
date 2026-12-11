"use client";

import { startTransition, useActionState, useState, type FormEvent } from "react";
import type { FormState } from "@/app/admin/actions";
import { dangerButton, hintClass, inputClass, labelClass } from "./ui";

const compact = (value: string) => value.toUpperCase().replace(/\s+/g, "");

/**
 * Deleting a course removes all its weeks, materials and uploaded files, so
 * the button only works after the course code is typed (checked again on the
 * server).
 */
export function DeleteCourseForm({
  action,
  code,
  weeks,
  materials,
  files,
}: {
  action: (state: FormState, formData: FormData) => Promise<FormState>;
  code: string;
  weeks: number;
  materials: number;
  files: number;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  const [typed, setTyped] = useState("");
  const matches = compact(typed) === compact(code);
  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(() => formAction(formData));
  }
  return (
    <form onSubmit={onSubmit} className="mt-3">
      <p className="text-sm text-stone-800">
        This deletes {code} with its {weeks} {weeks === 1 ? "week" : "weeks"} and {materials}{" "}
        {materials === 1 ? "material" : "materials"}
        {files > 0 && (
          <>
            , including {files} uploaded {files === 1 ? "file" : "files"}
          </>
        )}
        . It cannot be undone. To hide the course for now instead, use <strong>Take off the website</strong> at the
        top of this page.
      </p>
      <div className="mt-3 flex flex-wrap items-end gap-3">
        <div>
          <label htmlFor="confirm-delete" className={labelClass}>
            Type {code} to confirm
          </label>
          <input
            id="confirm-delete"
            name="confirm"
            autoComplete="off"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            className={`${inputClass} w-48`}
            aria-describedby="confirm-delete-hint"
          />
          <p id="confirm-delete-hint" className={hintClass}>
            The button works once the code matches.
          </p>
        </div>
        <button type="submit" className={`${dangerButton} mb-5 py-2`} disabled={!matches || pending}>
          {pending ? "Deleting…" : "Delete this course"}
        </button>
      </div>
      {state?.error && (
        <p role="alert" className="text-sm font-medium text-crimson-800">
          {state.error}
        </p>
      )}
    </form>
  );
}
