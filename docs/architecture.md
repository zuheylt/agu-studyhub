# Architecture

## Overview

```
Team spreadsheet (.xlsx)                       Team members in the browser
   │  Save As CSV                                 │  /admin (sign in with an emailed code)
   ▼                                              │  server actions, checked by row-level security
data/raw/*.csv                                    │  files uploaded straight to Supabase Storage
   │  npm run import:syllabus  (validated)        │
   ▼                                              ▼
data/courses/<slug>.json ──npm run export:seed──► Supabase (PostgreSQL + Storage + Auth)
                           supabase/seed.sql         tables: department, course, week, material,
                           npx supabase db push      admin_user, change_log; view public_material
                                                     │
                                                     │  lib/data.ts reads as an anonymous visitor
                                                     ▼  ("use cache", tag "content")
                                         Next.js pages on Vercel
                                           /                 homepage: search + departments
                                           /courses/[slug]   course page (?week=N)
                                           /admin/...        admin panel (not cached)
```

- **Supabase is the source of truth** for the content. The website reads it,
  and team members edit it in `/admin`.
- **The spreadsheet** is still where new courses start:
  1. the importer turns it into JSON;
  2. `npm run export:seed` turns the JSON into `supabase/seed.sql`;
  3. `npx supabase db push --remote --include-seed` loads it.

  The seed skips courses that already exist, so edits made in `/admin` are never
  overwritten.
- **The database structure** lives in `supabase/migrations/`:
  - Every change is a new file, applied with `npx supabase db push --remote`.
  - Never edit a migration that has already been pushed.
  - `supabase/config.toml` holds the sign-in settings (redirect addresses, the
    email template in `supabase/templates/`); apply them with
    `npx supabase config push`.

## Why we started with JSON (Week 3)

The first version kept the content in typed JSON files:

- the pages could be built and tested before any accounts or database existed;
- the import from the spreadsheet could be tested first.

JSON could not do three things the requirements need:

- sign-in for AGU-only materials (FR-5);
- changing content without a redeploy (FR-8, FR-9);
- private file storage (NFR-3).

So in Week 4 the content moved to Supabase. The JSON files had the same four
levels as the database, so the move was a data migration: pages and
components did not change. Only `lib/data.ts` was rewritten.

## How the JSON files map onto the database

| JSON (`lib/types.ts`) | Supabase (`supabase/migrations/`) | Notes |
|---|---|---|
| `Department.id` (`"common-core"`) | `department.slug` | The table also has a numeric `id` primary key. |
| `Department.name` | `department.name` | |
| `Department.aliases` | `department.aliases` (`text[]`) | Spreadsheet spellings ("MBG"), used by the importer. |
| `Course.code` / `slug` / `title` | `course.code` / `slug` / `title` | |
| `Course.departmentId` | `course.department_id` | Foreign key, looked up by department slug. |
| `Course.instructor`, `description`, `hasLab` | `course.instructor`, `description`, `has_lab` | |
| `Course.sharingMode` (`"agu-only"`) | `course.sharing_mode` (`'agu_only'`) | Enum values: replace `-` with `_`. |
| — | `course.published` | Every course in the JSON is loaded as published; unpublish it in `/admin`. |
| `Course.weeks[]` | `week` rows with `course_id` | |
| `Week.number`, `topic` | `week.week_number`, `topic` | 1–16 in both. |
| `Week.subtopics`, `objectives` | `week.subtopics`, `learning_objectives` (`text[]`) | |
| `Week.materials[]` | `material` rows with `week_id` | |
| `Material.title`, `url`, `source` | `material.title`, `url`, `source` | `url` may be empty in both ("coming soon"). |
| `Material.type` (`"lab-explanation"`) | `material.type` (`'lab_explanation'`) | The SQL enum also has `'other'`. |
| `Material.section`, `visibility` | `material.section`, `visibility` | |
| `Material.license` | `material.licence_note` | |
| Array order of `Week.materials` | `material.position` | Order inside a section. |
| `Material.id` (`"phys-101-w3-vector-addition"`) | `material.id` (number) | The website uses the number as text. |
| — | `material.storage_path` | Uploaded file in Supabase Storage (only in the database; never in JSON). |

## Who can see and change what

The rules are enforced by the database (row-level security in the migration),
not only by the website. Anyone could call the Supabase API with the public
key, so the database itself must refuse what a visitor may not see.

| | Anonymous visitor (everyone now) | Signed-in @agu.edu.tr student (next) | Admin (`admin_user` table) |
|---|---|---|---|
| Published courses, weeks | read | read | read, write |
| `syllabus-only` course (BENG 427) | topics only, no materials | same | everything |
| `public` material | shown | shown | read, write |
| `agu-only` material | locked card: the view `public_material` returns it **without link or file** | opens through `/materials/<id>` | read, write |
| `hidden` material | not returned | not returned | read, write |
| Deleted material (`deleted_at` set, "Recently deleted") | not returned; its file is in `materials-private` | not returned | read, restore, delete forever |
| Files in bucket `materials` (public materials) | can open | can open | upload, delete |
| Files in bucket `materials-private` (AGU-only, hidden) | no | signed link (5 min) for AGU-only files only | upload, delete |
| `change_log`, `admin_user` | no | no | read |

`lib/visibility.ts` applies the same rules when rendering.

**MBG 206 videos:** a `public` material inside an `agu-only` course, such as
the YouTube videos the MBG 206 instructor recommends, stays visible to
everyone. Only the course's own files are restricted.

**Admin rights:** an admin is any signed-in user whose email is in
`admin_user`. Signing in alone gives no rights. Add an admin in the Supabase
SQL Editor:

```sql
insert into admin_user (email) values ('name@agu.edu.tr');
```

The list is not in the repository, because the repository is public.

**Change log:** every insert, update and delete on courses, weeks and
materials made by a signed-in user is written to `change_log` by a database
trigger. It records who made the change, when, and the row before and after.
`/admin` shows the latest 20.

## Rendering and caching

- **Data layer.** `lib/data.ts` loads all content in one cached function
  (`"use cache"`, `cacheTag("content")`, `cacheLife("minutes")`). It reads
  with the anonymous client, so the cached result is the same for every
  visitor.
  - Every admin action calls `updateTag("content")`, so the next page view
    shows the change.
  - Changes made directly in the Supabase dashboard appear within about a
    minute.
  - The 1-minute refresh is also a safety net: a page rebuild that read the
    data just before a change but was saved just after it is kept as fresh by
    Next.js. Links from the admin panel to the website do not prefetch, so the
    admin's own clicks do not start such rebuilds (dev-notes, Week 4 #17).
- **Importer.** `lib/import/syllabus.ts` turns spreadsheet sheets (from an
  uploaded `.xlsx`/`.csv` in the panel, or CSV files on disk for
  `npm run import:syllabus`) into `Course` objects with the same checks in
  both places.
- **Course pages.** Prerendered at build time (`generateStaticParams`), with
  the course body inside a `<Suspense>` boundary. Next.js can then prerender
  them again after an admin edit (see dev-notes, "Moving to Supabase").
- **Selected week.** Only the selected week depends on the URL (`?week=3`).
  Week links are ordinary links, so they work without JavaScript.
- **Admin pages.** They read the sign-in cookie, so they are rendered for
  every request inside `<Suspense>` and never cached. The Supabase client for
  them is created after `await connection()`.
- **`proxy.ts`** runs before rendering:
  - It checks `/courses/<slug>` against the database and returns a real 404
    for unknown courses. If the database cannot be reached, it lets the page
    decide.
  - For `/admin`, `/signin` and `/materials/<id>` it refreshes the sign-in
    cookies (server components cannot save a refreshed session). On `/admin`
    it also sends signed-out visitors to the login page. Pages and server
    actions still check the session and admin rights themselves.
- **Student sign-in (FR-5).** Course pages stay cached and identical for
  everyone, so they cannot depend on who is signed in. A locked card's
  **Open** button links to `/materials/<id>` (a route handler, never cached),
  which checks the sign-in and forwards to the link or to a 5-minute signed
  link to the private file. Which label the button shows ("Sign in to open" or
  "Open") and the header's sign-in state are filled in by the browser.
- **Client components** receive only codes, titles and week topics, never
  material links.
- **`/auth/callback`**, where the link in the sign-in email leads, does not
  sign in when it is opened. It shows a button, and the one-time token is used
  only when the button is pressed. Mail scanners such as Microsoft Safe Links
  open every link in an email and would otherwise use up the token (dev-notes,
  Week 4 #16).

## File uploads

The browser uploads files directly to Supabase Storage, using the admin's
session. Server actions accept at most 1 MB and Vercel functions about
4.5 MB, so files cannot go through the website's server.

- **Upload path:** `<course-slug>/week-<n>/<timestamp>-<safe-file-name>`, at
  most 50 MB per file (free plan). Videos belong on YouTube.
- **Saving:** the server action checks the path, saves the row, and moves the
  file between `materials` and `materials-private` when its visibility
  changes.
- **Replacing or deleting** a material deletes its file.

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
