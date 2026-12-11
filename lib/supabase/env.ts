/**
 * Supabase project settings. Both values are public by design: the
 * publishable key only allows what the row-level security policies in
 * supabase/migrations/ allow. The secret (service_role) key is not used
 * anywhere in this app.
 */
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";

export function assertSupabaseEnv() {
  if (!SUPABASE_URL || !SUPABASE_KEY) {
    throw new Error(
      "Supabase is not configured. Copy .env.example to .env.local and fill in " +
        "NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY " +
        "(on Vercel: Project Settings → Environment Variables).",
    );
  }
}

/** Storage buckets for uploaded files (see supabase/migrations/, "Storage"). */
export const PUBLIC_BUCKET = "materials";
export const PRIVATE_BUCKET = "materials-private";

/** Public link of a file in the public bucket. */
export function publicFileUrl(storagePath: string): string {
  const path = storagePath.split("/").map(encodeURIComponent).join("/");
  return `${SUPABASE_URL}/storage/v1/object/public/${PUBLIC_BUCKET}/${path}`;
}
