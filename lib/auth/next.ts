/** Where to go after signing in, kept between the two sign-in steps and the email link. */
export const NEXT_COOKIE = "studyhub_next";

/** The AGU address check for students; the database's is_agu_user() does the same. */
export function isAguEmail(email: string): boolean {
  return email.trim().toLowerCase().endsWith("@agu.edu.tr");
}

/**
 * Only paths on this site ("/materials/12", "/admin"), never "//evil.com" or
 * "https://…", so a crafted sign-in link cannot send someone elsewhere.
 */
export function safeNext(value: unknown): string | null {
  if (typeof value !== "string") return null;
  if (!value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return null;
  return value.length <= 200 ? value : null;
}
