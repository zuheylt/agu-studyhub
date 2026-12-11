import type { VisibilityDb } from "@/lib/database.types";
import { PRIVATE_BUCKET, PUBLIC_BUCKET } from "@/lib/supabase/env";
import type { createUserClient } from "@/lib/supabase/server";

type UserClient = Awaited<ReturnType<typeof createUserClient>>;

/**
 * Uploaded files live in the public bucket only while their material is
 * public. AGU-only and hidden materials keep their file in the private
 * bucket, so the file cannot be opened by guessing its address.
 */
export function bucketFor(visibility: VisibilityDb | "agu-only"): string {
  return visibility === "public" ? PUBLIC_BUCKET : PRIVATE_BUCKET;
}

/**
 * Where a material's file is now: a deleted material ("Recently deleted")
 * always has its file in the private bucket, whatever its visibility.
 */
export function currentBucket(m: { visibility: VisibilityDb; deleted_at?: string | null }): string {
  return m.deleted_at ? PRIVATE_BUCKET : bucketFor(m.visibility);
}

/** Moves a file to the other bucket (Supabase cannot move across buckets). */
export async function moveFile(db: UserClient, path: string, from: string, to: string) {
  if (from === to) return;
  const { data: blob, error: downloadError } = await db.storage.from(from).download(path);
  if (downloadError || !blob) throw new Error(`Could not read the file to move it: ${downloadError?.message}`);
  const { error: uploadError } = await db.storage
    .from(to)
    .upload(path, blob, { contentType: blob.type || undefined, upsert: true });
  if (uploadError) throw new Error(`Could not move the file: ${uploadError.message}`);
  await removeFile(db, path, from);
}

export async function removeFile(db: UserClient, path: string, bucket: string) {
  const { error } = await db.storage.from(bucket).remove([path]);
  // The database change has already been saved; a leftover file is only
  // wasted space, so report it in the server log instead of failing.
  if (error) console.error(`Could not delete ${bucket}/${path}: ${error.message}`);
}

/** Shown in the admin panel: the original file name without the upload prefix. */
export function fileNameOf(path: string): string {
  return path.split("/").pop()!.replace(/^\d+-/, "");
}
