"use client";

import Link from "next/link";
import { useEffect, useRef, type KeyboardEvent } from "react";

export interface WeekNavItem {
  number: number;
  topic: string;
}

/**
 * 14-week navigation. One list of links, styled as a sidebar on desktop and a
 * horizontal scrollable bar on phones. Each link sets ?week=N, so a week can
 * be bookmarked and shared. Keyboard: Tab reaches the current week; arrow
 * keys, Home and End move between weeks (NFR-5).
 */
export function WeekNav({
  weeks,
  selected,
}: {
  weeks: WeekNavItem[];
  /** null while the selected week is still loading (static shell). */
  selected: number | null;
}) {
  const listRef = useRef<HTMLOListElement>(null);

  // Keep the current week visible in the horizontal bar on phones. Only the
  // bar scrolls: scrollIntoView() would also scroll the whole page.
  useEffect(() => {
    const list = listRef.current;
    const active = list?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!list || !active || list.scrollWidth <= list.clientWidth) return;
    const item = active.parentElement ?? active;
    list.scrollTo({ left: item.offsetLeft - list.clientWidth / 2 + item.clientWidth / 2 });
  }, [selected]);

  function onKeyDown(event: KeyboardEvent<HTMLOListElement>) {
    const links = Array.from(listRef.current?.querySelectorAll<HTMLAnchorElement>("a") ?? []);
    const index = links.indexOf(document.activeElement as HTMLAnchorElement);
    if (index < 0) return;
    const keys: Record<string, number> = {
      ArrowDown: index + 1,
      ArrowRight: index + 1,
      ArrowUp: index - 1,
      ArrowLeft: index - 1,
      Home: 0,
      End: links.length - 1,
    };
    if (!(event.key in keys)) return;
    event.preventDefault();
    const next = links[Math.max(0, Math.min(links.length - 1, keys[event.key]))];
    next.focus();
  }

  // Roving tab stop: only the current week is in the Tab order, so keyboard
  // users do not have to tab through 14 links to reach the content.
  const tabStop = selected ?? weeks[0]?.number;

  return (
    <nav aria-label="Weeks" className="lg:sticky lg:top-20">
      <h2 className="mb-3 hidden text-xs font-bold uppercase tracking-wider text-stone-600 lg:block">
        Weekly schedule
      </h2>
      <ol
        ref={listRef}
        onKeyDown={onKeyDown}
        className="scrollbar-thin -mx-4 flex snap-x gap-2 overflow-x-auto px-4 pb-2 lg:mx-0 lg:max-h-[calc(100vh-8rem)] lg:flex-col lg:gap-1 lg:overflow-y-auto lg:overflow-x-visible lg:px-0 lg:pb-0"
      >
        {weeks.map((week) => {
          const active = week.number === selected;
          return (
            <li key={week.number} className="shrink-0 snap-start lg:shrink">
              <Link
                href={`?week=${week.number}`}
                scroll={false}
                aria-current={active ? "page" : undefined}
                tabIndex={week.number === tabStop ? 0 : -1}
                className={`flex items-center gap-2 rounded-md border px-3 py-2 text-sm transition lg:items-start lg:border-transparent ${
                  active
                    ? "border-crimson-600 bg-crimson-600 font-semibold text-white"
                    : "border-stone-300 bg-white text-stone-800 hover:border-crimson-600 hover:bg-crimson-50 lg:hover:border-transparent"
                }`}
              >
                <span className="whitespace-nowrap font-semibold lg:w-16 lg:shrink-0">
                  Week {week.number}
                </span>
                <span className={`hidden lg:line-clamp-2 lg:block ${active ? "" : "text-stone-600"}`}>
                  {week.topic}
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
