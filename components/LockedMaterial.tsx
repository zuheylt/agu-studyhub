import type { Material } from "@/lib/types";
import { LockedOpenLink } from "./LockedOpenLink";
import { MaterialMeta } from "./MaterialMeta";
import { LockIcon } from "./SharingBadge";

/**
 * An AGU-only material (FR-5). The page is the same for every visitor and
 * never contains the link: "Open" goes to /materials/[id], which checks the
 * visitor's AGU sign-in and only then sends them to the file or link.
 */
export function LockedMaterial({
  material,
}: {
  material: Pick<Material, "id" | "title" | "type" | "source" | "license" | "available">;
}) {
  return (
    <div className="rounded-md border border-crimson-200 bg-crimson-50 p-4">
      <div className="flex flex-wrap items-start gap-3">
        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-crimson-700 ring-1 ring-crimson-200">
          <LockIcon className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <h4 className="font-semibold text-stone-900">{material.title}</h4>
          <p className="mt-1 text-sm font-medium text-crimson-800">
            {material.available === false ? "For AGU students · coming soon" : "For AGU students"}
          </p>
          <MaterialMeta material={material} />
        </div>
        {material.available !== false && (
          // Under the text on phones (aligned with the title), beside it on wider screens.
          <div className="w-full pl-11 sm:w-auto sm:pl-0">
            <LockedOpenLink id={material.id} title={material.title} />
          </div>
        )}
      </div>
    </div>
  );
}
