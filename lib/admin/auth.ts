import { redirect } from "next/navigation";
import { createUserClient } from "@/lib/supabase/server";

type UserClient = Awaited<ReturnType<typeof createUserClient>>;

export type AdminSession =
  | { status: "signed-out" }
  | { status: "not-admin"; email: string }
  | { status: "admin"; email: string; db: UserClient };

/**
 * Who is using /admin. The session is verified by Supabase (getClaims checks
 * the token's signature), and admin rights come from the admin_user table via
 * is_admin(), the same function the row-level security policies use.
 */
export async function getAdminSession(): Promise<AdminSession> {
  const db = await createUserClient();
  const { data } = await db.auth.getClaims();
  const email = typeof data?.claims?.email === "string" ? data.claims.email : "";
  if (!email) return { status: "signed-out" };
  const { data: isAdmin, error } = await db.rpc("is_admin");
  if (error) throw new Error(`Could not check admin rights: ${error.message}`);
  return isAdmin ? { status: "admin", email, db } : { status: "not-admin", email };
}

/** For admin pages: signed-out visitors go to the login page. */
export async function requireAdminPage() {
  const session = await getAdminSession();
  if (session.status === "signed-out") redirect("/admin/login");
  return session;
}

/** For server actions: re-checks the session on every call, never trusts the page. */
export async function requireAdminAction() {
  const session = await getAdminSession();
  if (session.status !== "admin") throw new Error("You need to sign in as an admin to do this.");
  return session;
}
