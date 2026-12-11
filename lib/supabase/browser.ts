"use client";

import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "../database.types";
import { SUPABASE_KEY, SUPABASE_URL } from "./env";

/**
 * Browser client, used only by the admin panel to upload files straight to
 * Supabase Storage (so large files do not pass through the website's server).
 * It uses the admin's session cookie; storage policies check is_admin().
 */
export function createBrowserSupabase() {
  return createBrowserClient<Database>(SUPABASE_URL, SUPABASE_KEY);
}
