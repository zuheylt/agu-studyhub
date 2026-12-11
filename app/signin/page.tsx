import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { signOut } from "@/app/auth/actions";
import { secondaryButton } from "@/components/admin/ui";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { SignInForm } from "@/components/SignInForm";
import { isAguEmail, safeNext } from "@/lib/auth/next";
import { createUserClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Sign in · AGU StudyHub",
  robots: { index: false, follow: false },
};

/** Student sign-in (FR-5): opens the materials marked "AGU students only". */
export default function SignInPage(props: PageProps<"/signin">) {
  return (
    <>
      <Header />
      <main id="main" className="flex-1 bg-surface-muted">
        <div className="mx-auto max-w-md px-4 py-12 sm:py-16">
          <div className="rounded-lg border border-stone-200 bg-white p-6 sm:p-8">
            <h1 className="text-2xl font-bold text-stone-900">Sign in with your AGU email</h1>
            <p className="mt-2 text-sm text-stone-700">
              Some materials are only for AGU students, at the instructor&apos;s request. We email you a one-time
              code; no password or account needed.
            </p>
            <Suspense>
              <SignInBody searchParams={props.searchParams} />
            </Suspense>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}

async function SignInBody({ searchParams }: { searchParams: PageProps<"/signin">["searchParams"] }) {
  const params = await searchParams;
  const next = safeNext(params.next) ?? "/";
  const db = await createUserClient();
  const { data } = await db.auth.getClaims();
  const email = typeof data?.claims?.email === "string" ? data.claims.email : "";

  if (email && isAguEmail(email)) redirect(next);
  if (email) {
    // Signed in, but not with an AGU address (e.g. a team member's Gmail).
    return (
      <div className="mt-5 space-y-4">
        <p role="alert" className="rounded-md bg-crimson-50 p-3 text-sm text-crimson-900 ring-1 ring-crimson-200">
          You are signed in as <strong>{email}</strong>, which is not an AGU address, so AGU-only materials stay
          locked. Sign out, then sign in with your @agu.edu.tr address.
        </p>
        <form action={signOut}>
          <input type="hidden" name="next" value={`/signin?next=${encodeURIComponent(next)}`} />
          <button type="submit" className={secondaryButton}>
            Sign out
          </button>
        </form>
      </div>
    );
  }

  return (
    <>
      {params.error === "link" && (
        <p role="alert" className="mt-4 rounded-md bg-crimson-50 p-3 text-sm font-medium text-crimson-800">
          That sign-in link did not work (it may have expired or been opened in another browser). Request a new code
          below.
        </p>
      )}
      <SignInForm audience="student" next={next} />
    </>
  );
}
