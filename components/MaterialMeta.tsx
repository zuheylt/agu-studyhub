import type { Material, MaterialType } from "@/lib/types";

export const TYPE_LABELS: Record<MaterialType, string> = {
  slides: "Slides",
  video: "Video",
  syllabus: "Syllabus",
  reading: "Reading",
  "lab-explanation": "Lab explanation",
  oer: "OER",
  simulation: "Simulation",
  other: "Other",
};

/** Type, source and licence/permission note of a material (FR-4). */
export function MaterialMeta({
  material,
}: {
  material: Pick<Material, "type" | "source" | "license">;
}) {
  return (
    <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-sm">
      <dt className="text-stone-600">Type</dt>
      <dd className="text-stone-800">{TYPE_LABELS[material.type]}</dd>
      <dt className="text-stone-600">Source</dt>
      <dd className="text-stone-800">{material.source}</dd>
      <dt className="text-stone-600">Licence</dt>
      <dd className="text-stone-800">{material.license}</dd>
    </dl>
  );
}
