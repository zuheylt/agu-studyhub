import type { SharingMode } from "@/lib/types";

const LABELS: Record<SharingMode, { text: string; description: string; className: string }> = {
  full: {
    text: "Instructor materials",
    description: "The instructor allows their materials to be shared publicly.",
    className: "bg-crimson-600 text-white border-crimson-600",
  },
  "agu-only": {
    text: "AGU students only",
    description: "Some materials are only for AGU students and need an @agu.edu.tr sign-in.",
    className: "bg-white text-crimson-700 border-crimson-600",
  },
  "syllabus-only": {
    text: "Syllabus only",
    description: "The instructor allows the description and weekly topics only, no files.",
    className: "bg-stone-100 text-stone-700 border-stone-300",
  },
};

/** Shows a course's sharing mode (FR-5, FR-6). */
export function SharingBadge({ mode, size = "sm" }: { mode: SharingMode; size?: "sm" | "md" }) {
  const label = LABELS[mode];
  return (
    <span
      title={label.description}
      className={`inline-flex items-center gap-1 rounded-full border font-semibold ${label.className} ${
        size === "md" ? "px-3 py-1 text-sm" : "px-2.5 py-0.5 text-xs"
      }`}
    >
      {mode === "agu-only" && <LockIcon />}
      {label.text}
    </span>
  );
}

export function sharingModeDescription(mode: SharingMode): string {
  return LABELS[mode].description;
}

export function LockIcon({ className = "h-3.5 w-3.5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" className={className}>
      <path
        fillRule="evenodd"
        d="M10 1a4.5 4.5 0 0 0-4.5 4.5V9H5a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6a2 2 0 0 0-2-2h-.5V5.5A4.5 4.5 0 0 0 10 1Zm3 8V5.5a3 3 0 1 0-6 0V9h6Z"
        clipRule="evenodd"
      />
    </svg>
  );
}
