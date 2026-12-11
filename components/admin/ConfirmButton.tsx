"use client";

import { useFormStatus } from "react-dom";
import { dangerButton } from "./ui";

/** Submit button that asks for confirmation first (deleting, taking a course offline). */
export function ConfirmButton({
  label,
  question,
  pendingLabel = "Deleting…",
  ariaLabel,
}: {
  label: string;
  question: string;
  pendingLabel?: string;
  /** A longer name for screen readers when the label alone is ambiguous. */
  ariaLabel?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      className={dangerButton}
      disabled={pending}
      aria-label={ariaLabel}
      onClick={(event) => {
        if (!window.confirm(question)) event.preventDefault();
      }}
    >
      {pending ? pendingLabel : label}
    </button>
  );
}
