import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { confirmSignIn } from "@/app/admin/actions";
import { primaryButton } from "@/components/admin/ui";

export const metadata: Metadata = {
  title: "Sign in · AGU StudyHub",
  robots: { index: false, follow: false },
};

/**
 * Where the link in the sign-in email leads.
 *
 * Opening this page does NOT sign anyone in: it only shows a button. Mail
 * filters such as Microsoft Defender Safe Links (used for @agu.edu.tr) open
 * every link in an email to scan it. If opening the link signed in, the
 * scanner would use up the one-time token, and the person's own click or
 * code would then fail ("wrong or has expired"). Scanners do not press
 * buttons, so the token is only used by the confirmSignIn server action.
 */
export default function SignInLinkPage(props: PageProps<"/auth/callback">) {
  return (
    <main id="main" className="flex flex-1 items-center justify-center bg-surface-muted px-4 py-16">
      <div className="w-full max-w-md rounded-lg border border-stone-200 bg-white p-6 text-center sm:p-8">
        <Suspense>
          <SignInButton searchParams={props.searchParams} />
        </Suspense>
      </div>
    </main>
  );
}

async function SignInButton({ searchParams }: { searchParams: PageProps<"/auth/callback">["searchParams"] }) {
  const params = await searchParams;
  const value = (key: string) => {
    const v = params[key];
    return typeof v === "string" ? v : "";
  };
  const tokenHash = value("token_hash");
  const type = value("type");
  const code = value("code");

  if (!tokenHash && !code) {
    return (
      <>
        <h1 className="text-xl font-bold text-stone-900">This sign-in link is incomplete</h1>
        <p className="mt-2 text-stone-700">Request a new sign-in email.</p>
        <Link href="/admin/login" className={`${primaryButton} mt-5`}>
          Go to sign-in
        </Link>
      </>
    );
  }

  return (
    <form action={confirmSignIn}>
      <h1 className="text-xl font-bold text-stone-900">Sign in to AGU StudyHub admin</h1>
      <p className="mt-2 text-stone-700">Press the button to finish signing in.</p>
      <input type="hidden" name="token_hash" value={tokenHash} />
      <input type="hidden" name="type" value={type} />
      <input type="hidden" name="code" value={code} />
      <button type="submit" className={`${primaryButton} mt-5 w-full`}>
        Sign in
      </button>
    </form>
  );
}
