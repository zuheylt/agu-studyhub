/**
 * lib/types.ts uses hyphens in enum values ("agu-only", "lab-explanation"),
 * the Postgres enums in supabase/migrations/ use underscores ("agu_only").
 */
type Underscored<T extends string> = T extends `${infer A}-${infer B}` ? `${A}_${Underscored<B>}` : T;
type Hyphenated<T extends string> = T extends `${infer A}_${infer B}` ? `${A}-${Hyphenated<B>}` : T;

export function toDbEnum<T extends string>(value: T): Underscored<T> {
  return value.replace(/-/g, "_") as Underscored<T>;
}

export function fromDbEnum<T extends string>(value: T): Hyphenated<T> {
  return value.replace(/_/g, "-") as Hyphenated<T>;
}
