import type { CourseSummary } from "./types";

/**
 * Course search (FR-1). "phys101", "PHYS 101", "physics" and "Physics 1"
 * should all find PHYS 101, so both sides are reduced to lowercase letters and
 * digits without accents (ç→c, ş→s, ı→i) before comparing.
 */
export function normalise(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/ı/g, "i")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

const compact = (value: string) => normalise(value).replace(/ /g, "");

const ROMAN: Record<string, string> = { i: "1", ii: "2", iii: "3", iv: "4" };

/** "Calculus I" → "calculus 1", so a search for "calculus 1" also matches. */
function withArabicNumerals(title: string): string {
  return normalise(title)
    .split(" ")
    .map((word) => ROMAN[word] ?? word)
    .join(" ");
}

function haystack(course: CourseSummary): string {
  return [course.code, course.title, withArabicNumerals(course.title)].map(compact).join("|");
}

/**
 * Every word of the query must appear in the code or the title; the words may
 * be typed with or without spaces ("phys101" or "phys 101"). Code matches are
 * listed first.
 */
export function searchCourses(courses: CourseSummary[], query: string): CourseSummary[] {
  const words = normalise(query).split(" ").filter(Boolean);
  if (words.length === 0) return courses;
  const whole = words.join("");

  return courses
    .map((course) => {
      const hay = haystack(course);
      const matches = hay.includes(whole) || words.every((w) => hay.includes(w));
      if (!matches) return null;
      const code = compact(course.code);
      const rank = code.startsWith(whole) ? 0 : compact(course.title).startsWith(whole) ? 1 : 2;
      return { course, rank };
    })
    .filter((hit): hit is { course: CourseSummary; rank: number } => hit !== null)
    .sort((a, b) => a.rank - b.rank || a.course.code.localeCompare(b.course.code))
    .map((hit) => hit.course);
}
