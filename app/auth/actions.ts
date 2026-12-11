"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { isAguEmail, NEXT_COOKIE, safeNext } from "@/lib/auth/next";
import { createUserClient } from "@/lib/supabase/server";

// Sign-in with a one-time code sent by email (Supabase Auth), for students
// (/signin, @agu.edu.tr only) and the team (/admin/login, any address on the
// admin list). Both get the same email; only the next page differs.

export type LoginState = { step: "email" | "code"; email: string; error?: string };

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const aguOnly = formData.get("audience") === "student";
  if (!z.email().safeParse(email).success) {
    return { step: "email", email, error: "Enter a valid email address." };
  }
  if (aguOnly && !isAguEmail(email)) {
    return { step: "email", email, error: "Use your AGU email address (it ends in @agu.edu.tr)." };
  }
  const db = await createUserClient();

  if (formData.get("step") === "email") {
    const h = await headers();
    const origin = h.get("origin") ?? `https://${h.get("host")}`;
    const { error } = await db.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: `${origin}/auth/callback` },
    });
    if (error) {
      return {
        step: "email",
        email,
        error:
          error.status === 429
            ? "Too many sign-in emails were sent. Wait a few minutes and try again."
            : `Could not send the email: ${error.message}`,
      };
    }
    // For the link in the email (same browser); the code step gets it from the form.
    const next = safeNext(formData.get("next"));
    const store = await cookies();
    if (next) store.set(NEXT_COOKIE, next, { httpOnly: true, sameSite: "lax", secure: true, path: "/", maxAge: 3600 });
    else store.delete(NEXT_COOKIE);
    return { step: "code", email };
  }

  const token = String(formData.get("code") ?? "").replace(/\s/g, "");
  if (!/^\d{6,10}$/.test(token)) {
    return { step: "code", email, error: "Enter the code from the email (only digits)." };
  }
  const { error } = await db.auth.verifyOtp({ email, token, type: "email" });
  if (error) {
    return { step: "code", email, error: "That code is wrong or has expired. Each code works once (also not after the link in the same email was used). Reload this page to request a new one." };
  }
  (await cookies()).delete(NEXT_COOKIE);
  redirect(safeNext(formData.get("next")) ?? "/");
}

/**
 * The button on /auth/callback (the page the email link opens). The one-time
 * token is only used here, never when the page is merely opened, so mail
 * scanners that open links cannot use it up. See app/auth/callback/page.tsx.
 */
export async function confirmSignIn(formData: FormData) {
  const tokenHash = String(formData.get("token_hash") ?? "");
  const type = String(formData.get("type") ?? "");
  const code = String(formData.get("code") ?? "");
  const db = await createUserClient();

  let ok = false;
  if (tokenHash && (type === "email" || type === "magiclink" || type === "signup")) {
    ok = !(await db.auth.verifyOtp({ token_hash: tokenHash, type })).error;
  } else if (code) {
    // Supabase's default email: a PKCE code, only valid in the browser that asked for it.
    ok = !(await db.auth.exchangeCodeForSession(code)).error;
  }
  // Opened in the browser that asked for the email: back to where they were.
  // On another device there is no cookie: admins go to the panel, students home.
  const store = await cookies();
  const next = safeNext(store.get(NEXT_COOKIE)?.value);
  if (!ok) redirect(next?.startsWith("/admin") ? "/admin/login?error=link" : "/signin?error=link");
  store.delete(NEXT_COOKIE);
  if (next) redirect(next);
  const { data: isAdmin } = await db.rpc("is_admin");
  redirect(isAdmin ? "/admin" : "/");
}

export async function signOut(formData: FormData) {
  const db = await createUserClient();
  await db.auth.signOut();
  redirect(safeNext(formData.get("next")) ?? "/admin/login");
}
