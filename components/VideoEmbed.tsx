/**
 * Embeds a video from its original location (FR-7): never re-hosted.
 * YouTube videos use the privacy-enhanced youtube-nocookie.com player.
 * Without a URL, shows a "video coming soon" placeholder.
 */
export function VideoEmbed({ url, title }: { url?: string; title: string }) {
  if (!url) {
    return (
      <div className="flex aspect-video w-full flex-col items-center justify-center gap-2 rounded-md border border-dashed border-stone-300 bg-stone-50 text-center sm:aspect-[3/1]">
        <svg viewBox="0 0 24 24" className="h-10 w-10 text-stone-400" aria-hidden="true">
          <path
            fill="currentColor"
            d="M4 5h11a2 2 0 0 1 2 2v2.5l4-2.5v10l-4-2.5V17a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z"
          />
        </svg>
        <p className="font-semibold text-stone-700">Video coming soon</p>
        <p className="max-w-xs px-4 text-sm text-stone-600">
          The lecture recording will be embedded here from its original location.
        </p>
      </div>
    );
  }

  const youTubeId = getYouTubeId(url);
  if (!youTubeId) {
    return (
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className="flex aspect-video w-full items-center justify-center rounded-md border border-stone-300 bg-stone-50 font-semibold text-crimson-700 underline"
      >
        Watch “{title}” on the original site<span className="sr-only"> (opens in a new tab)</span>
      </a>
    );
  }

  return (
    <div className="aspect-video w-full overflow-hidden rounded-md bg-stone-900">
      <iframe
        src={`https://www.youtube-nocookie.com/embed/${youTubeId}?rel=0`}
        title={title}
        loading="lazy"
        allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
        referrerPolicy="strict-origin-when-cross-origin"
        allowFullScreen
        className="h-full w-full"
      />
    </div>
  );
}

/** Accepts youtube.com/watch?v=…, youtu.be/…, /embed/… and /shorts/… links. */
export function getYouTubeId(url: string): string | null {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  const host = parsed.hostname.replace(/^www\.|^m\./, "");
  let id: string | null = null;
  if (host === "youtu.be") id = parsed.pathname.slice(1);
  else if (host === "youtube.com" || host === "youtube-nocookie.com") {
    id = parsed.searchParams.get("v");
    const m = parsed.pathname.match(/^\/(?:embed|shorts|live)\/([^/]+)/);
    if (!id && m) id = m[1];
  }
  return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
}
