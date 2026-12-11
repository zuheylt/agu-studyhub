import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { SUPABASE_KEY, SUPABASE_URL } from "@/lib/supabase/env";

/**
 * Runs before rendering, for two jobs:
 *
 * 1. /courses/[slug]: unknown slugs must answer with HTTP 404, not 200. With
 *    Cache Components the course page streams its static shell first, which
 *    fixes the status at 200 before notFound() runs (see "Status codes" in the
 *    Next.js loading.js docs). Checking the slug here gives a real 404. The
 *    page keeps its own notFound() as a second line of defence, and if the
 *    database cannot be reached we let the request through to it.
 *
 * 2. /admin, /signin, /materials/[id]: refreshes the Supabase sign-in cookies
 *    (a refreshed session must be saved here: server components cannot set
 *    cookies). On /admin it also sends signed-out visitors to the login page.
 *    This is only a convenience; every admin page and server action checks
 *    the session and admin rights again itself.
 */
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname.startsWith("/courses/")) return checkCourse(request);
  return refreshSession(request);
}

async function checkCourse(request: NextRequest) {
  const slug = decodeURIComponent(request.nextUrl.pathname.split("/")[2] ?? "");
  // Slugs look like "phys-101"; anything else cannot be a course.
  if (!/^[a-z0-9-]{1,40}$/i.test(slug)) return notFound(request);

  let matches: { slug: string }[];
  try {
    const response = await fetch(
      `${SUPABASE_URL}/rest/v1/course?select=slug&published=is.true&slug=ilike.${encodeURIComponent(slug)}`,
      { headers: { apikey: SUPABASE_KEY }, signal: AbortSignal.timeout(2000) },
    );
    if (!response.ok) return;
    matches = await response.json();
  } catch {
    return; // database unreachable: let the page decide
  }

  if (matches.some((m) => m.slug === slug)) return;
  // "/courses/PHYS-101" → "/courses/phys-101"
  const other = matches[0]?.slug;
  if (other) {
    const url = request.nextUrl.clone();
    url.pathname = `/courses/${other}`;
    return NextResponse.redirect(url, 308);
  }
  return notFound(request);
}

function notFound(request: NextRequest) {
  // No route matches this path, so app/not-found.tsx renders with status 404.
  return NextResponse.rewrite(new URL("/_course-not-found", request.url));
}

async function refreshSession(request: NextRequest) {
  let response = NextResponse.next({ request });
  const supabase = createServerClient(SUPABASE_URL, SUPABASE_KEY, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) response.cookies.set(name, value, options);
        for (const [key, value] of Object.entries(headers)) response.headers.set(key, value);
      },
    },
  });
  const { data } = await supabase.auth.getClaims();

  const { pathname } = request.nextUrl;
  if (!data?.claims && pathname.startsWith("/admin") && pathname !== "/admin/login") {
    const url = request.nextUrl.clone();
    url.pathname = "/admin/login";
    url.search = "";
    return NextResponse.redirect(url);
  }
  return response;
}

export const config = {
  matcher: ["/courses/:slug", "/admin", "/admin/:path*", "/signin", "/materials/:id"],
};
