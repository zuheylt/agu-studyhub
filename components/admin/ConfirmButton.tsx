"use client";

import { useFormStatus } from "react-dom";
import { dangerButton } from "./ui";

/** Submit button that asks for confirmation first (used for deleting). */
export function ConfirmButton({ label, question }: { label: string; question: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      className={dangerButton}
      disabled={pending}
      onClick={(event) => {
        if (!window.confirm(question)) event.preventDefault();
      }}
    >
      {pending ? "Deleting…" : label}
    </button>
  );
}
