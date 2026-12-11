"use client";

import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "../database.types";
import { SUPABASE_KEY, SUPABASE_URL } from "./env";

/**
 * Browser client: the admin panel uploads files straight to Supabase Storage
 * with it (so large files do not pass through the website's server; storage
 * policies check is_admin()), and the public pages read who is signed in.
 */
export function createBrowserSupabase() {
  return createBrowserClient<Database>(SUPABASE_URL, SUPABASE_KEY);
}
