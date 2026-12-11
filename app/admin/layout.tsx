import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Admin · AGU StudyHub",
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <>
      <header className="border-b border-stone-200 bg-white">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-50 focus:rounded focus:bg-crimson-600 focus:px-4 focus:py-2 focus:text-white"
        >
          Skip to main content
        </a>
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link href="/admin" className="text-base font-bold tracking-tight text-stone-900">
            AGU <span className="text-crimson-600">StudyHub</span>{" "}
            <span className="ml-1 rounded bg-stone-900 px-1.5 py-0.5 text-xs font-semibold uppercase tracking-wider text-white">
              Admin
            </span>
          </Link>
          {/* No prefetch from the admin panel: a prefetch rebuilds the public page,
              and one running while the admin saves can store the old version
              (dev-notes, Week 4 #17). */}
          <nav aria-label="Admin" className="flex items-center gap-4 text-sm font-medium text-stone-700">
            <Link href="/admin/help" className="hover:text-crimson-700">
              Help
            </Link>
            <Link href="/" prefetch={false} className="hover:text-crimson-700">
              View website →
            </Link>
          </nav>
        </div>
      </header>
      <main id="main" className="flex-1 bg-surface-muted">
        <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-8">{children}</div>
      </main>
    </>
  );
}
