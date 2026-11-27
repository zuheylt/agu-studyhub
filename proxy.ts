import { NextResponse, type NextRequest } from "next/server";
import courses from "@/data/courses";

/**
 * Unknown course slugs must answer with HTTP 404, not 200.
 *
 * With Cache Components the course page streams its static shell first, which
 * fixes the status at 200 before notFound() runs (see the "Status codes"
 * section of the Next.js loading.js docs). Checking the slug here, before
 * rendering starts, gives a real 404. The page keeps its own notFound() as a
 * second line of defence.
 */
const knownSlugs = new Set(courses.map((c) => (c as { slug: string }).slug));

export function proxy(request: NextRequest) {
  const slug = decodeURIComponent(request.nextUrl.pathname.split("/")[2] ?? "");
  if (knownSlugs.has(slug)) return;
  // "/courses/PHYS-101" → "/courses/phys-101"
  if (knownSlugs.has(slug.toLowerCase())) {
    const url = request.nextUrl.clone();
    url.pathname = `/courses/${slug.toLowerCase()}`;
    return NextResponse.redirect(url, 308);
  }
  {
    // No route matches this path, so app/not-found.tsx renders with status 404.
    return NextResponse.rewrite(new URL("/_course-not-found", request.url));
  }
}

export const config = {
  matcher: "/courses/:slug",
};
