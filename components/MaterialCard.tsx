import type { Material } from "@/lib/types";
import { isLocked } from "@/lib/visibility";
import { LockedMaterial } from "./LockedMaterial";
import { MaterialMeta } from "./MaterialMeta";
import { VideoEmbed, getYouTubeId } from "./VideoEmbed";

/** One material with its type, source and licence/permission note (FR-4). */
export function MaterialCard({ material }: { material: Material }) {
  if (isLocked(material)) {
    // Only the public fields are passed on: the link never reaches the page.
    const { id, title, type, source, license, available } = material;
    return <LockedMaterial material={{ id, title, type, source, license, available }} />;
  }

  if (material.type === "video") {
    return (
      <div className="rounded-md border border-stone-200 bg-white p-4">
        <VideoEmbed url={material.url} title={material.title} />
        <div className="mt-3 flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
          <div className="min-w-0">
            <h4 className="font-semibold text-stone-900">{material.title}</h4>
            <MaterialMeta material={material} />
          </div>
          {material.url && (
            <OpenLink
              url={material.url}
              label={getYouTubeId(material.url) ? "Watch on YouTube" : "Open original"}
            />
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3 rounded-md border border-stone-200 bg-white p-4 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0">
        <h4 className="font-semibold text-stone-900">{material.title}</h4>
        <MaterialMeta material={material} />
      </div>
      {material.url ? (
        <OpenLink url={material.url} label={material.type === "simulation" ? "Open simulation" : "Open"} />
      ) : (
        <span className="shrink-0 text-sm text-stone-600">Link coming soon</span>
      )}
    </div>
  );
}

function OpenLink({ url, label }: { url: string; label: string }) {
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-md border border-crimson-600 px-3 py-1.5 text-sm font-semibold text-crimson-700 hover:bg-crimson-600 hover:text-white"
    >
      {label}
      <svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" className="h-4 w-4">
        <path d="M11 3a1 1 0 1 0 0 2h2.59l-6.3 6.29a1 1 0 1 0 1.42 1.42L15 6.41V9a1 1 0 1 0 2 0V4a1 1 0 0 0-1-1h-5Z" />
        <path d="M5 5a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2v-3a1 1 0 1 0-2 0v3H5V7h3a1 1 0 0 0 0-2H5Z" />
      </svg>
      <span className="sr-only">(opens in a new tab)</span>
    </a>
  );
}
