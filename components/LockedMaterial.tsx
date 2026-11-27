import type { Material } from "@/lib/types";
import { MaterialMeta } from "./MaterialMeta";
import { LockIcon } from "./SharingBadge";

/**
 * Stub for FR-5. AGU-only materials are shown as a locked card. The link is
 * never rendered or sent to the browser; real @agu.edu.tr sign-in comes with
 * Supabase Auth.
 */
export function LockedMaterial({ material }: { material: Pick<Material, "title" | "type" | "source" | "license"> }) {
  return (
    <div className="rounded-md border border-crimson-200 bg-crimson-50 p-4">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-crimson-700 ring-1 ring-crimson-200">
          <LockIcon className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <h4 className="font-semibold text-stone-900">{material.title}</h4>
          <p className="mt-1 text-sm font-medium text-crimson-800">
            Available to AGU students — sign-in coming soon
          </p>
          <MaterialMeta material={material} />
        </div>
      </div>
    </div>
  );
}
