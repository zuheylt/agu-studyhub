"use client";

import { useEffect, useState } from "react";
import { createBrowserSupabase } from "@/lib/supabase/browser";

/**
 * The signed-in visitor's email, read in the browser (null: signed out,
 * undefined: not known yet). Pages are cached and the same for everyone, so
 * anything personal is filled in here, after the page has loaded.
 */
export function useSignedInEmail(): string | null | undefined {
  const [email, setEmail] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    const supabase = createBrowserSupabase();
    supabase.auth.getSession().then(({ data }) => setEmail(data.session?.user.email ?? null));
    const { data } = supabase.auth.onAuthStateChange((_event, session) => setEmail(session?.user.email ?? null));
    return () => data.subscription.unsubscribe();
  }, []);
  return email;
}

/** "/signin?next=<this page>", so signing in comes back here. */
export function signInHref(): string {
  if (typeof window === "undefined") return "/signin";
  return `/signin?next=${encodeURIComponent(window.location.pathname + window.location.search)}`;
}
