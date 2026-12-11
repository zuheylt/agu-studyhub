"use client";

import { useSignedInEmail } from "./useSignedInEmail";

/** "Sign in to open" for visitors, "Open" once signed in; both go through /materials/[id]. */
export function LockedOpenLink({ id, title }: { id: string; title: string }) {
  const email = useSignedInEmail();
  const label = email?.toLowerCase().endsWith("@agu.edu.tr") ? "Open" : "Sign in to open";
  return (
    <a
      href={`/materials/${id}`}
      aria-label={`${label}: ${title}`}
      className="inline-block shrink-0 rounded-md bg-crimson-600 px-3 py-2 text-sm font-semibold text-white hover:bg-crimson-700"
    >
      {label}
    </a>
  );
}
