# AGU StudyHub

An MIT OpenCourseWare-style platform that gives Abdullah Gül University students one place to find instructor-approved course materials, syllabi and open educational resources (OER), organised course by course and week by week.

Live: **https://agu-studyhub.vercel.app** (admin panel: `/admin`)

Class project, **Group 8**:

| Member | Discipline | Role |
|---|---|---|
| Akın Aslanoğlu | Computer Engineering | Technical lead: platform and tools |
| Züheyr Temel | Computer Engineering | Technical lead: content structure and data |
| Furkan Emre Altun | Architecture | Design lead: UI/UX |
| Merve Nida Yeniçeri | Molecular Biology and Genetics | Content research and instructor communication |

## Status

- Week 2: requirements defined, stack proposed.
- Week 3: first working version (MVP). Homepage with course search and department categories; course pages with 14-week navigation, instructor materials, lab content and OER sections; content imported from the team spreadsheet.
- **Week 4: content in Supabase, admin panel.** Team members sign in at `/admin` and add, edit, hide or delete materials (links or uploaded files) and weekly topics; changes appear on the website immediately. See [docs/requirements.md](docs/requirements.md#e-implementation-status-week-4-supabase-and-admin-panel) for which requirements are done.

| Course | Sharing mode | Content in this version |
|---|---|---|
| PHYS 101 Physics I | full | 14 weeks, lecture-video placeholders, 14 PhET simulations |
| MBG 206 Microbiology | AGU only | 14 weeks, instructor-recommended YouTube videos, locked lecture slides |
| BENG 427 Tissue Biomaterial Interaction | syllabus only | 15 weeks of topics, no materials (instructor's request) |
| MATH 151 Calculus I | full | course information only, weekly plan not yet in the spreadsheet |

## Stack

| Layer | Now | Next |
|---|---|---|
| Frontend | Next.js 16 (App Router) + TypeScript + Tailwind CSS 4 | same |
| Content | Supabase (PostgreSQL), schema in `supabase/migrations/` | same |
| Auth | Supabase Auth, email code: team members at `/admin/login`, students at `/signin` (only `@agu.edu.tr`) to open AGU-only materials | |
| Files | Supabase Storage: public bucket + private bucket (AGU-only, hidden); videos stay on YouTube | signed links for students |
| Hosting | Vercel (free tier) | same |
| Development | Claude Code, Git and GitHub, Supabase CLI | same |

How it fits together, and who can see what: [docs/architecture.md](docs/architecture.md).

## Run it locally

Requires Node.js 20.9 or newer.

```bash
npm install
cp .env.example .env.local   # then fill in the two Supabase values
npm run dev                  # http://localhost:3000
```

The two values are in the Supabase dashboard under Project Settings → API Keys: the project URL and the **publishable** key. Both are public. Never put the secret key in `.env.local` or anywhere in this repository; the app does not need it.

Other commands:

```bash
npm run build        # production build (also validates every course JSON file)
npm run start        # serve the production build
npm run lint         # ESLint
npm run import:syllabus   # rebuild data/courses/*.json from data/raw/*.csv (see below)
npm run export:seed       # data/courses/*.json -> supabase/seed.sql
npm run check:a11y   # accessibility check, needs `npm run start` running (BASE_URL=http://localhost:3000)
```

## Admin panel

Go to `/admin` and sign in with your email address (any address on the admin list, AGU or not): you get an email with an 8-digit code and a link; either works, the link also on another device. Only addresses on the admin list can change anything.

Sign-in emails are sent from the team Gmail account through Gmail's SMTP server (about 500 emails a day). The SMTP settings, including the Gmail app password, are entered only in the Supabase dashboard (Authentication → Emails → SMTP Settings), never in this repository. The email text is `supabase/templates/sign-in.html`. To add someone, run this in Supabase → SQL Editor (the list is not in this repository because it is public):

```sql
insert into admin_user (email) values ('name@agu.edu.tr');
```

The panel is written for team members who use it now and then: **Help** (top right, `/admin/help`) explains the common tasks step by step, and [docs/usability-test.md](docs/usability-test.md) is a 5-task test to run with a new team member.

In the panel you can:

- **add a course** by hand (**+ New course**) or **import courses from the team spreadsheet** (**Import from spreadsheet**, see below). New courses start as **drafts**: the top of each course page says whether it is on the website, with a **Publish course** / **Take off the website** button;
- edit a course's code, department, title, description, instructor, lab flag and what the instructor allowed us to share. The code is also the web address (`MATH 152` → `/courses/math-152`), so changing it breaks links to the old address;
- **delete a course** with all its weeks, materials and uploaded files (under "Delete this course…" at the bottom; type the course code to confirm). To hide it for now, use Take off the website instead;
- add, rename and delete **departments** (only empty ones can be deleted), including the other names the spreadsheet may use for them;
- add, edit and delete weeks (topic, subtopics, learning objectives);
- add a material to a week (**+ Add material** on each week) as an **uploaded file** (PDF, slides…, up to 50 MB), a **link** (YouTube links become an embedded player) or **coming soon**; choose who can see it: everyone, AGU students only (locked card) or nobody (hidden). New materials start as "AGU students only" in an AGU-only course, and as hidden in a weekly-topics-only course;
- edit, move or delete materials, and change their order with the ↑ ↓ buttons. **Delete** takes a material off the website at once but keeps it under **Recently deleted** at the bottom of the course page, with **Undo** / **Restore**; its file moves to the private bucket meanwhile. **Delete forever** removes it and its file.

Every change is logged with who made it (see "Recent changes" on `/admin`). Before publishing a material, make sure it has a matching entry in the permission tracking sheet, and write that permission in the licence/permission note.

## Student sign-in

Materials marked "AGU students only" show a **Sign in to open** button. Students sign in at `/signin` (or with **AGU sign-in** in the header) with their `@agu.edu.tr` address: they get the same email with a code and a link as the team, and afterwards go straight back to the material. No account needs to be created in advance, and signing in gives no access to `/admin`. Every sign-in sends one email, so keep an eye on the email limit in the Supabase dashboard (Authentication → Rate Limits) and Gmail's own limit of about 500 emails a day.

## Database changes (Supabase CLI)

The database structure is in `supabase/migrations/`, the sign-in settings in `supabase/config.toml`. One-time setup on your computer, in your own terminal:

```bash
npx supabase login
npx supabase link --project-ref <project ref>
```

Then:

```bash
npx supabase db push --remote --dry-run   # what would change
npx supabase db push --remote             # apply new migrations
npx supabase config diff                  # preview sign-in settings
npx supabase config push                  # apply them
```

Never edit a migration that has been pushed: add a new file instead.

## Import a syllabus from the spreadsheet

Course content comes from the shared workbook **AGU_StudyHub_Syllabus_Template.xlsx**. Do not commit the `.xlsx`: it also contains the permission tracking and handoff sheets.

### In the admin panel (easiest)

`/admin` → **Import from spreadsheet** → choose the `.xlsx` (or the Course Overview and Weekly Syllabus sheets saved as CSV) → **Check the file**. Nothing is saved yet: you see a summary ("1 course can be created, 1 needs fixing in the spreadsheet…"), then every course with its weeks and materials, its errors (which block it) and notes, each naming the spreadsheet tab and row. Tick the courses to create and press **Create**. The file is checked again on the server before anything is saved. Courses that are already on the site are never changed; edit them in the panel, or delete one first to import it again. The workbook is only read, never stored.

### With the command line

This writes the courses to `data/courses/*.json` and `supabase/seed.sql` in the repository, so they are also used for local development. The checks are the same as in the panel (`lib/import/syllabus.ts`).

1. In Excel, open each sheet below and use **File → Save As → CSV UTF-8**. Plain "CSV" also works: the importer reads Turkish Windows exports (Windows-1254, `;` separators).

   | Sheet | Save as |
   |---|---|
   | Course Overview | `data/raw/courses.csv` |
   | Weekly Syllabus | `data/raw/weekly-syllabus.csv` |
   | Resource Inventory | `data/raw/resource-inventory.csv` |

2. Run the importer, for all courses or only some:

   ```bash
   npm run import:syllabus
   npm run import:syllabus -- "PHYS 101" MBG206
   npm run import:syllabus -- --dry-run        # check only, write nothing
   ```

3. Read the output. **Errors** (missing topic, duplicate week, broken link, unknown department…) name the CSV line and stop that course from being written. **Warnings** are things that were skipped on purpose, such as the "Finals" row.
4. Load new courses into Supabase: `npm run export:seed`, then `npx supabase db push --remote --include-seed`. Courses that already exist in the database are skipped, so changes made in `/admin` are kept. To change an existing course, use `/admin`.
5. Commit `data/raw/*.csv`, `data/courses/*` and `supabase/seed.sql`.

What the importer expects:

- **Course Overview**: course name, course code (`PHYS101` or `PHYS 101`), department (must match `data/departments.json`, including its aliases), instructor, permission status, approved materials. Permission status sets the sharing mode: *Approved* → full, *Approved – Restricted* → AGU only, *Partially Approved* → syllabus only. Optional extra columns: `Description`, `Sharing Mode`, `Has Lab`.
- **Weekly Syllabus**: one row per course week. Week is `1`–`16`, or a range such as `14-15`. Subtopics can be separated by `;`, line breaks or commas. Learning-objective codes go in brackets, e.g. `(LO1, LO2)`. Video links go in "Instructor-Recommended Video Links", several per cell allowed.
- **Resource Inventory**: one row per extra resource (OER, simulation, reading…). A row is imported only when its **Status** is `Published` (public), `AGU only`, or `Hidden`/`Withdrawn` (kept but not shown). It must have a source and a licence/permission note. **Website Placement** chooses the section: `OER`, `Instructor materials` or `Lab`.
- Course descriptions are not in the workbook yet; add them in `/admin`.

Problems we hit with the real spreadsheet, and how the importer handles them: [docs/dev-notes.md](docs/dev-notes.md).

## Repository layout

```
app/                      Pages: / (homepage), /courses/[slug], 404
app/admin/                Admin panel: login, courses, materials; actions.ts (server actions)
app/auth/                 Sign-in actions (email code), and /auth/callback where the email link leads
app/signin/               Student sign-in (@agu.edu.tr)
app/materials/[id]/       Opens a material: checks the AGU sign-in, then forwards to the link or a signed file link
components/               Header, SearchBar, DepartmentGrid, CourseCard, WeekNav, WeekContent,
                          MaterialCard, VideoEmbed, LockedMaterial, SharingBadge, …
components/admin/         MaterialForm (with file upload), ActionForm, AdminBar, …
lib/types.ts              Content model: Department → Course → Week → Material
lib/data.ts               Reads the content from Supabase for the public website (cached)
lib/supabase/             Supabase clients (anonymous, signed-in user, browser) and settings
lib/admin/                Admin session checks, storage helpers, saving imported courses
lib/import/               Spreadsheet importer (shared by the panel and the CLI), .xlsx/.csv reader
lib/database.types.ts     TypeScript description of the database tables
lib/visibility.ts         Sharing-mode and visibility rules (FR-5, FR-6, FR-9)
lib/search.ts             Course search (FR-1)
lib/schema.ts             zod validation for the JSON files (importer)
proxy.ts                  Real 404 for unknown courses; keeps sign-in sessions fresh
data/departments.json     Departments
data/courses/*.json       One file per course (generated by the importer)
data/raw/*.csv            CSV exports of the team spreadsheet
scripts/import-syllabus.ts  CSV → JSON importer (command line around lib/import/)
scripts/export-seed.ts    JSON → supabase/seed.sql
scripts/check-a11y.mjs    axe-core accessibility check
supabase/migrations/      Database structure (tables, security rules, storage buckets)
supabase/config.toml      Supabase CLI settings: sign-in redirect addresses, email template
docs/                     Requirements, architecture, development notes, screenshots
```

## Material permissions

Instructors set different conditions for sharing. **Never commit course files (slides, PDFs, videos) to this repository**, which is public. Upload files in `/admin` instead: they go to Supabase Storage, and AGU-only or hidden files to the private bucket. Videos go to YouTube (Unlisted is fine) and are embedded. AGU-only materials are shown as locked cards; only people signed in with an @agu.edu.tr address can open them (through a 5-minute link for files), and the database never gives their link or file to anyone else. Every published material must have a matching entry in the team's permission tracking sheet (NFR-4).

## Deploying

The site runs at https://agu-studyhub.vercel.app. To set up a new deployment:

1. Import the GitHub repository in Vercel. `vercel.json` runs the server functions in Frankfurt (`fra1`), close to Turkey.
2. Under Settings → Environment Variables add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (same values as `.env.local`). Without them the build stops with a message saying so.
3. If the address changes, update `site_url` and `additional_redirect_urls` in `supabase/config.toml` and run `npx supabase config push`. Otherwise the link in the sign-in email does not work (the code still does).

Every push to `main` deploys.
