/** Shared Tailwind classes for the admin forms. */
export const inputClass =
  "mt-1 block w-full rounded-md border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 placeholder:text-stone-500 focus:border-crimson-600";
export const labelClass = "block text-sm font-semibold text-stone-800";
export const hintClass = "mt-1 text-xs text-stone-600";
export const primaryButton =
  "inline-flex items-center justify-center rounded-md bg-crimson-600 px-4 py-2 text-sm font-semibold text-white hover:bg-crimson-700 disabled:cursor-wait disabled:opacity-70";
export const secondaryButton =
  "inline-flex items-center justify-center rounded-md border border-stone-300 bg-white px-4 py-2 text-sm font-semibold text-stone-800 hover:border-crimson-600 hover:text-crimson-700";
export const dangerButton =
  "inline-flex items-center justify-center rounded-md border border-crimson-300 bg-white px-3 py-1.5 text-sm font-semibold text-crimson-700 hover:bg-crimson-50";

/**
 * The three sharing modes in plain words (the course's "sharing_mode"):
 * what the instructor allowed. Used on the course page and the new-course form.
 */
export const SHARING_CHOICES: ["full" | "agu_only" | "syllabus_only", string, string][] = [
  ["full", "Everything approved", "Materials can be shown to everyone."],
  [
    "agu_only",
    "AGU students only",
    "The course's own files (slides, recordings) are only for AGU students. Public links such as YouTube or PhET can still be public.",
  ],
  ["syllabus_only", "Weekly topics only", "No materials at all; the website shows the description and weekly topics."],
];
