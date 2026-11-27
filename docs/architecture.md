# Architecture (Week 3 MVP)

## Overview

```
Team spreadsheet (.xlsx, OneDrive)
   │  Save As CSV (one file per sheet)
   ▼
data/raw/courses.csv, weekly-syllabus.csv, resource-inventory.csv
   │  npm run import:syllabus   (scripts/import-syllabus.ts, validated with zod)
   ▼
data/courses/<slug>.json  +  data/departments.json
   │  lib/data.ts   (the only module that reads data/; validates again at build time)
   ▼
Next.js App Router pages, prerendered at build time
   /                    homepage: search + department categories
   /courses/[slug]      course page: header + 14-week view (?week=N)
   404                  unknown course or page
```

## Why JSON first

The Week 2 plan uses Supabase (PostgreSQL, Auth limited to @agu.edu.tr, Storage)
for content. For the first version we keep the content in typed JSON files
instead, as a **temporary step**:

- the team could build and test the pages this week without accounts, keys or
  a running database;
- the JSON files are generated from the same spreadsheet the content team
  already uses, so nothing is typed twice;
- every file is checked by the same zod schema in the importer and at build
  time, so a mistake fails the build instead of showing a broken page;
- the JSON has exactly the same four levels as `supabase/schema.sql`
  (department → course → week → material), so moving to the database is a
  data migration, not a redesign.

JSON alone cannot do three things the requirements need, and these wait for
Supabase: real sign-in for AGU-only materials (FR-5), changing content without
a redeploy (FR-8, FR-9), and private file storage with signed links (NFR-3).

## How the JSON maps onto the Supabase tables

| JSON (`lib/types.ts`) | Supabase (`supabase/schema.sql`) | Notes |
|---|---|---|
| `Department.id` (`"common-core"`) | `department.slug` | The table also has a numeric `id` primary key. |
| `Department.name` | `department.name` | |
| `Department.aliases` | — | Only used by the importer to match spreadsheet spellings ("MBG"). |
| `Course.code` / `slug` / `title` | `course.code` / `slug` / `title` | |
| `Course.departmentId` | `course.department_id` | Foreign key, looked up by department slug. |
| `Course.instructor`, `description`, `hasLab` | `course.instructor`, `description`, `has_lab` | |
| `Course.sharingMode` (`"agu-only"`) | `course.sharing_mode` (`'agu_only'`) | Enum values: replace `-` with `_`. |
| — | `course.published` | Every course in the JSON counts as published. |
| `Course.weeks[]` | `week` rows with `course_id` | |
| `Week.number`, `topic` | `week.week_number`, `topic` | 1–16 in both. |
| `Week.subtopics`, `objectives` | `week.subtopics`, `learning_objectives` (`text[]`) | |
| — | `week.position` | Array order in the JSON. |
| `Week.materials[]` | `material` rows with `week_id` | |
| `Material.title`, `url`, `source` | `material.title`, `url`, `source` | `url` may be empty in both ("coming soon"). |
| `Material.type` (`"lab-explanation"`) | `material.type` (`'lab_explanation'`) | The SQL enum also has `'other'`. |
| `Material.section`, `visibility` | `material.section`, `visibility` | |
| `Material.license` | `material.licence_note` | |
| `Material.id` (`"phys-101-w3-vector-addition"`) | — | Becomes a numeric id; the text id can be kept as a unique column if useful. |
| — | `material.storage_path` | For uploaded files (Supabase Storage); not used yet. |

Migration plan for the next version:

1. Create the Supabase project and run `supabase/schema.sql`.
2. Write a one-off script that reads `data/departments.json` and
   `data/courses/*.json` and inserts the rows (the mapping above).
3. Replace the body of `lib/data.ts` with Supabase queries. Pages and
   components only call `getCourses()`, `getCourse(slug)`,
   `getDepartments()`…, so they do not change.
4. Add Supabase Auth (Microsoft/AGU e-mail only) and remove the
   "sign-in coming soon" stub in `lib/visibility.ts`; row-level security then
   decides who sees AGU-only materials.

## Visibility rules

`lib/visibility.ts` and the `"read visible materials"` policy in `schema.sql`
apply the same rules:

| | Anonymous visitor (this version: everyone) | Signed-in @agu.edu.tr user (next version) |
|---|---|---|
| `syllabus-only` course (BENG 427) | description + weekly topics, no materials | same |
| `public` material | shown | shown |
| `agu-only` material | locked card, **no link rendered** | shown |
| `hidden` material | not shown | not shown (admins only) |

A `public` material inside an `agu-only` course (the YouTube videos that the
MBG 206 instructor recommends) stays visible to everyone; only the course's
own files (slides) are restricted. This was a team decision in Week 3, and
`schema.sql` was changed to match.

Because there is no sign-in yet, **links to AGU-only files must not be put in
the JSON**: the repository is the only protection. The current data has
none: the MBG 206 slides are announced, without a link.

## Rendering

- Next.js 16 with Cache Components. Every course page is prerendered at build
  time (`generateStaticParams`). Only the selected week depends on the URL
  (`?week=3`), so it streams in behind a `<Suspense>` boundary while the
  course header and layout are served instantly.
- Week links are ordinary links, so they work without JavaScript and can be
  bookmarked. A small client component adds arrow-key navigation and keeps the
  current week visible in the mobile bar.
- Client components (search, week navigation) receive only codes, titles and
  week topics, never material links.
- `proxy.ts` returns a real HTTP 404 for unknown course URLs. Without it the
  streamed page would send a 200 status before the "not found" check runs.

## Design tokens

Defined in `app/globals.css` (`@theme`) and used as Tailwind classes
(`bg-crimson-600`, `text-crimson-700`, …). There was no high-fidelity mockup
in the repository yet, so the layout follows the Week 2 wireframes; colours,
type and spacing should be updated from Furkan's style guide when it is added
to `/design/`.

| Pair | Colours | Contrast (WCAG AA needs 4.5:1 for text, 3:1 for UI) |
|---|---|---|
| White on crimson-600 (buttons, active week, badge) | #ffffff / #a6192e | 7.5:1 |
| Crimson-700 on white (course codes, links) | #8a1426 / #ffffff | 9.5:1 |
| Crimson-800 on crimson-50 (locked card note) | #6e0f1e / #fbf3f4 | 11.0:1 |
| Stone-900 on white (headings) | #1c1917 / #ffffff | 17.5:1 |
| Stone-600 on white (secondary text) | #57534e / #ffffff | 7.6:1 |
| Stone-600 on surface-muted (hero, OER section) | #57534e / #f5f5f4 | 7.0:1 |
| Stone-700 on stone-100 (syllabus-only badge) | #44403c / #f5f5f4 | 9.4:1 |
| Crimson-600 focus outline on white | #a6192e / #ffffff | 7.5:1 |

Font: Inter (Latin + Latin Extended, so Turkish characters render in the same
typeface).
