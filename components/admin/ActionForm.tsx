"use client";

import { startTransition, useActionState, type FormEvent, type ReactNode } from "react";
import type { FormState } from "@/app/admin/actions";
import { primaryButton } from "./ui";

/**
 * A form that runs a server action and shows its result (error or
 * confirmation) next to the submit button. The fields are passed as children.
 */
export function ActionForm({
  action,
  submitLabel,
  children,
  className,
}: {
  action: (state: FormState, formData: FormData) => Promise<FormState>;
  submitLabel: string;
  children: ReactNode;
  className?: string;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  function onSubmit(event: FormEvent<HTMLFormElement>) {
    // Not <form action>: React would clear the fields, losing edits when the server reports an error.
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(() => formAction(formData));
  }
  return (
    <form onSubmit={onSubmit} className={className}>
      {children}
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button type="submit" className={primaryButton} disabled={pending}>
          {pending ? "Saving…" : submitLabel}
        </button>
        {state?.error && (
          <p role="alert" className="text-sm font-medium text-crimson-800">
            {state.error}
          </p>
        )}
        {state?.ok && !pending && (
          <p role="status" className="text-sm font-medium text-emerald-800">
            {state.ok}
          </p>
        )}
      </div>
    </form>
  );
}
