import Link from "next/link";
import { signOut } from "@/app/admin/actions";
import { secondaryButton } from "./ui";

/** Breadcrumb, signed-in address and sign-out button at the top of every admin page. */
export function AdminBar({
  email,
  crumbs = [],
}: {
  email: string;
  crumbs?: { href?: string; label: string }[];
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 pb-4">
      <nav aria-label="Breadcrumb" className="text-sm text-stone-600">
        <ol className="flex flex-wrap items-center gap-1.5">
          <li>
            <Link href="/admin" className="hover:text-crimson-700 hover:underline">
              Admin
            </Link>
          </li>
          {crumbs.map((c) => (
            <li key={c.label} className="flex items-center gap-1.5">
              <span aria-hidden="true">/</span>
              {c.href ? (
                <Link href={c.href} className="hover:text-crimson-700 hover:underline">
                  {c.label}
                </Link>
              ) : (
                <span aria-current="page" className="font-medium text-stone-800">
                  {c.label}
                </span>
              )}
            </li>
          ))}
        </ol>
      </nav>
      <form action={signOut} className="flex items-center gap-3 text-sm text-stone-700">
        <span>
          Signed in as <strong className="font-semibold">{email}</strong>
        </span>
        <button type="submit" className={secondaryButton}>
          Sign out
        </button>
      </form>
    </div>
  );
}

/** Shown to people who signed in but are not in the admin_user table. */
export function NotAdmin({ email }: { email: string }) {
  return (
    <div className="mx-auto max-w-xl rounded-lg border border-stone-200 bg-white p-6">
      <h1 className="text-xl font-bold text-stone-900">No admin access</h1>
      <p className="mt-2 text-stone-700">
        You are signed in as <strong>{email}</strong>, but this address is not on the admin list. Ask a
        team member to add it (Supabase → SQL Editor:{" "}
        <code className="rounded bg-stone-100 px-1">insert into admin_user (email) values (&apos;…&apos;);</code>).
      </p>
      <form action={signOut} className="mt-4">
        <button type="submit" className={secondaryButton}>
          Sign out
        </button>
      </form>
    </div>
  );
}
