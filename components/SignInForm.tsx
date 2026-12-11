"use client";

import { useActionState } from "react";
import { login, type LoginState } from "../actions";
import { hintClass, inputClass, labelClass, primaryButton } from "@/components/admin/ui";

export function LoginForm() {
  const [state, formAction, pending] = useActionState<LoginState, FormData>(login, { step: "email", email: "" });

  return (
    <form action={formAction} className="mt-6 space-y-4">
      {state.step === "email" ? (
        <>
          <input type="hidden" name="step" value="email" />
          <div>
            <label htmlFor="email" className={labelClass}>
              Email address
            </label>
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              required
              defaultValue={state.email}
              className={inputClass}
            />
          </div>
          <button type="submit" className={`${primaryButton} w-full`} disabled={pending}>
            {pending ? "Sending…" : "Email me a sign-in code"}
          </button>
        </>
      ) : (
        <>
          <input type="hidden" name="step" value="code" />
          <input type="hidden" name="email" value={state.email} />
          <p role="status" className="rounded-md bg-stone-100 p-3 text-sm text-stone-800">
            We sent an email to <strong>{state.email}</strong>. Type the code from it below, or click the link in it
            (that also works on another device).
          </p>
          <div>
            <label htmlFor="code" className={labelClass}>
              Code
            </label>
            <input
              id="code"
              name="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              required
              autoFocus
              className={`${inputClass} tracking-[0.3em]`}
              aria-describedby="code-hint"
            />
            <p id="code-hint" className={hintClass}>
              Didn&apos;t get it? Check the spam folder, or reload this page to request a new one (at most one per
              minute).
            </p>
          </div>
          <button type="submit" className={`${primaryButton} w-full`} disabled={pending}>
            {pending ? "Checking…" : "Sign in"}
          </button>
        </>
      )}
      {state.error && (
        <p role="alert" className="text-sm font-medium text-crimson-800">
          {state.error}
        </p>
      )}
    </form>
  );
}
