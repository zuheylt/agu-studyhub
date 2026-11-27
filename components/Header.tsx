import Form from "next/form";
import Link from "next/link";

/**
 * Site header (homepage and course pages). On course pages it also has a
 * compact search box that sends the query to the homepage (?q=…).
 */
export function Header({ showSearch = false }: { showSearch?: boolean }) {
  return (
    <header className="sticky top-0 z-30 border-b border-stone-200 bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/85">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-50 focus:rounded focus:bg-crimson-600 focus:px-4 focus:py-2 focus:text-white"
      >
        Skip to main content
      </a>
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4 sm:px-6">
        <Link href="/" className="flex shrink-0 items-center gap-2.5" aria-label="AGU StudyHub, home">
          <Logo />
          <span className="text-lg font-bold tracking-tight text-stone-900">
            AGU <span className="text-crimson-600">StudyHub</span>
          </span>
        </Link>

        {showSearch ? (
          <Form action="/" role="search" className="ml-auto w-full max-w-xs">
            <label htmlFor="header-search" className="sr-only">
              Search courses by code or name
            </label>
            <input
              id="header-search"
              name="q"
              type="search"
              placeholder="Search course code or name"
              className="h-10 w-full rounded-md border border-stone-300 bg-white px-3 text-sm text-stone-900 placeholder:text-stone-500 focus:border-crimson-600"
            />
          </Form>
        ) : (
          <nav aria-label="Main" className="ml-auto hidden items-center gap-6 text-sm font-medium text-stone-700 sm:flex">
            <a href="#courses" className="hover:text-crimson-700">
              Courses
            </a>
            <a href="#departments" className="hover:text-crimson-700">
              Departments
            </a>
            <a href="#about" className="hover:text-crimson-700">
              About
            </a>
          </nav>
        )}

        <span
          className="hidden shrink-0 cursor-not-allowed rounded-md border border-stone-300 px-3 py-2 text-sm font-medium text-stone-600 md:inline-block"
          title="Sign-in with an @agu.edu.tr account is coming in the next version"
        >
          AGU sign-in <span className="text-xs text-stone-500">(coming soon)</span>
        </span>
      </div>
    </header>
  );
}

/** Simple monogram; not the official AGU logo. */
function Logo() {
  return (
    <svg width="36" height="36" viewBox="0 0 36 36" aria-hidden="true" className="shrink-0">
      <rect width="36" height="36" rx="7" className="fill-crimson-600" />
      <path d="M9 26V12h4v14zm7 0V10h4v16zm7 0V12h4v14z" fill="#fff" />
      <rect x="7" y="27" width="22" height="2.5" rx="1" fill="#fff" />
    </svg>
  );
}
