"use client";

import { useRouter } from "next/navigation";
import { createBrowserSupabase } from "@/lib/supabase/browser";
import { signInHref, useSignedInEmail } from "./useSignedInEmail";

/** Header: "Sign in", or the signed-in address with "Sign out". */
export function AccountButton() {
  const email = useSignedInEmail();
  const router = useRouter();
  const button =
    "shrink-0 rounded-md border border-stone-300 px-3 py-2 text-sm font-medium text-stone-800 hover:border-crimson-600 hover:text-crimson-700";

  if (email) {
    return (
      <div className="flex shrink-0 items-center gap-2 text-sm">
        <span className="hidden max-w-48 truncate text-stone-700 lg:inline" title={email}>
          {email}
        </span>
        <button
          type="button"
          className={button}
          onClick={async () => {
            await createBrowserSupabase().auth.signOut();
            router.refresh();
          }}
        >
          Sign out
        </button>
      </div>
    );
  }
  return (
    <a
      href="/signin"
      className={button}
      // The address of this page is only known in the browser.
      onClick={(event) => {
        event.preventDefault();
        window.location.assign(signInHref());
      }}
    >
      <span className="sm:hidden">Sign in</span>
      <span className="hidden sm:inline">AGU sign-in</span>
    </a>
  );
}
