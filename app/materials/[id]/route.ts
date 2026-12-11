import { NextResponse, type NextRequest } from "next/server";
import { PRIVATE_BUCKET, publicFileUrl } from "@/lib/supabase/env";
import { createPublicClient, createUserClient } from "@/lib/supabase/server";

/**
 * Opens a material: the "Open" button on a locked (AGU-only) card links here,
 * so the real link never appears in the cached course page (FR-5).
 *
 * - Not signed in → the sign-in page, which comes back here afterwards.
 * - Signed in with an @agu.edu.tr address (or as an admin) → the link, or for
 *   an uploaded file a signed link that works for 5 minutes. Row-level
 *   security and the storage policy check this again in the database.
 * - Signed in with another address → the sign-in page explains it.
 *
 * Public materials open for everyone, so an old bookmark keeps working.
 */
const SIGNED_LINK_SECONDS = 300;

export async function GET(request: NextRequest, ctx: RouteContext<"/materials/[id]">) {
  const { id } = await ctx.params;
  if (!/^\d{1,12}$/.test(id)) return unavailable();
  const materialId = Number(id);

  // What any visitor may know: does it exist on the website, and is it locked?
  const { data: listed } = await createPublicClient()
    .from("public_material")
    .select("id, visibility, url, storage_path, available, week(week_number, course(slug))")
    .eq("id", materialId)
    .maybeSingle();
  if (!listed) return unavailable();
  const week = listed.week as unknown as { week_number: number; course: { slug: string } } | null;
  const coursePage = week ? `/courses/${week.course.slug}?week=${week.week_number}` : "/";

  if (listed.visibility === "public") {
    const target = listed.url ?? (listed.storage_path ? publicFileUrl(listed.storage_path) : null);
    return go(request, target ?? coursePage);
  }
  if (!listed.available) return go(request, coursePage); // coming soon

  const db = await createUserClient();
  const { data: claims } = await db.auth.getClaims();
  const signIn = `/signin?next=${encodeURIComponent(`/materials/${materialId}`)}`;
  if (!claims?.claims) return go(request, signIn);

  // As the signed-in user: only AGU accounts and admins get this row.
  const { data: material } = await db
    .from("material")
    .select("url, storage_path")
    .eq("id", materialId)
    .eq("visibility", "agu_only")
    .is("deleted_at", null)
    .maybeSingle();
  if (!material) return go(request, signIn); // explains "not an AGU address"

  if (material.url) return go(request, material.url);
  if (material.storage_path) {
    const { data: signed, error } = await db.storage
      .from(PRIVATE_BUCKET)
      .createSignedUrl(material.storage_path, SIGNED_LINK_SECONDS);
    if (error || !signed) return unavailable("The file could not be opened. Please try again later.");
    return go(request, signed.signedUrl);
  }
  return go(request, coursePage);
}

function go(request: NextRequest, target: string) {
  const response = NextResponse.redirect(new URL(target, request.url), 303);
  // Depends on who is signed in: never store it in a shared cache.
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

function unavailable(message = "This material is not available (any more). It may have been removed from the course.") {
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Not available · AGU StudyHub</title></head><body style="font-family:system-ui,sans-serif;max-width:32rem;margin:4rem auto;padding:0 1rem;color:#1c1917"><h1 style="font-size:1.5rem">Not available</h1><p>${message}</p><p><a href="/" style="color:#a6192e">Back to AGU StudyHub</a></p></body></html>`;
  return new Response(html, {
    status: 404,
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "private, no-store" },
  });
}
