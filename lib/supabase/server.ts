import { createClient } from "@supabase/supabase-js";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { connection } from "next/server";
import type { Database } from "../database.types";
import { assertSupabaseEnv, SUPABASE_KEY, SUPABASE_URL } from "./env";

/**
 * Anonymous client without cookies, for the public website. It sees exactly
 * what an anonymous visitor may see, so its results can be cached and shared
 * between all visitors.
 */
export function createPublicClient() {
  assertSupabaseEnv();
  return createClient<Database>(SUPABASE_URL, SUPABASE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

/**
 * Client acting as the signed-in user (admin panel, server actions). Row-level
 * security decides what it may read and change. Create a new one per request.
 */
export async function createUserClient() {
  assertSupabaseEnv();
  // Only for a real request: the auth client reads the clock, which Next.js
  // does not allow while it prerenders or prefetches a page.
  await connection();
  const cookieStore = await cookies();
  return createServerClient<Database>(SUPABASE_URL, SUPABASE_KEY, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) cookieStore.set(name, value, options);
        } catch {
          // Called from a Server Component, where cookies are read-only.
          // proxy.ts refreshes the session cookies on every /admin request.
        }
      },
    },
  });
}
