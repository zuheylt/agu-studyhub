# AGU StudyHub

An MIT OpenCourseWare-style platform that gives Abdullah Gül University students one place to find instructor-approved course materials, syllabi and open educational resources (OER), organised course by course and week by week.

Class project, **Group 8**:

| Member | Discipline | Role |
|---|---|---|
| Akın Aslanoğlu | Computer Engineering | Technical lead: platform and tools |
| Züheyr Temel | Computer Engineering | Technical lead: content structure and data |
| Furkan Emre Altun | Architecture | Design lead: UI/UX |
| Merve Nida Yeniçeri | Molecular Biology and Genetics | Content research and instructor communication |

## Status

- Week 2: requirements defined, stack proposed.
- **Week 3: first working version (MVP).** Homepage with course search and department categories; course pages with 14-week navigation, instructor materials, lab content and OER sections; content imported from the team spreadsheet. See [docs/requirements.md](docs/requirements.md#e-implementation-status-week-3-mvp) for which requirements are done.

| Course | Sharing mode | Content in this version |
|---|---|---|
| PHYS 101 Physics I | full | 14 weeks, lecture-video placeholders, 14 PhET simulations |
| MBG 206 Microbiology | AGU only | 14 weeks, instructor-recommended YouTube videos, locked lecture slides |
| BENG 427 Tissue Biomaterial Interaction | syllabus only | 15 weeks of topics, no materials (instructor's request) |
| MATH 151 Calculus I | full | course information only, weekly plan not yet in the spreadsheet |

## Stack

| Layer | This version (MVP) | Next version |
|---|---|---|
| Frontend | Next.js 16 (App Router) + TypeScript + Tailwind CSS 4 | same |
| Content | Typed JSON files in `data/`, validated with zod | Supabase (PostgreSQL), see `supabase/schema.sql` |
| Auth | none: AGU-only materials are shown as locked cards | Supabase Auth, limited to `@agu.edu.tr` |
| Files | none stored: videos and resources are linked or embedded from their original location | Supabase Storage, public + private bucket |
| Hosting | Vercel (free tier) | same |
| Development | Claude Code, Git and GitHub | same |

Why JSON first, and how it maps onto the database: [docs/architecture.md](docs/architecture.md).

## Run it locally

Requires Node.js 20.9 or newer.

```bash
npm install
npm run dev          # http://localhost:3000
```

Other commands:

```bash
npm run build        # production build (also validates every course JSON file)
npm run start        # serve the production build
npm run lint         # ESLint
npm run import:syllabus   # rebuild data/courses/*.json from data/raw/*.csv (see below)
npm run check:a11y   # accessibility check, needs `npm run start` running (BASE_URL=http://localhost:3000)
```

## Import a syllabus from the spreadsheet

Course content comes from the shared workbook **AGU_StudyHub_Syllabus_Template.xlsx**. Do not commit the `.xlsx`: it also contains the permission tracking and handoff sheets. Only the CSV exports are committed.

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
4. Check the result with `npm run dev`, then commit `data/raw/*.csv` and `data/courses/*`.

What the importer expects:

- **Course Overview**: course name, course code (`PHYS101` or `PHYS 101`), department (must match `data/departments.json`, including its aliases), instructor, permission status, approved materials. Permission status sets the sharing mode: *Approved* → full, *Approved – Restricted* → AGU only, *Partially Approved* → syllabus only. Optional extra columns: `Description`, `Sharing Mode`, `Has Lab`.
- **Weekly Syllabus**: one row per course week. Week is `1`–`16`, or a range such as `14-15`. Subtopics can be separated by `;`, line breaks or commas. Learning-objective codes go in brackets, e.g. `(LO1, LO2)`. Video links go in "Instructor-Recommended Video Links", several per cell allowed.
- **Resource Inventory**: one row per extra resource (OER, simulation, reading…). A row is imported only when its **Status** is `Published` (public), `AGU only`, or `Hidden`/`Withdrawn` (kept but not shown). It must have a source and a licence/permission note. **Website Placement** chooses the section: `OER`, `Instructor materials` or `Lab`.
- Course descriptions are not in the workbook yet. A description typed into `data/courses/<slug>.json` is kept on the next import.

Problems we hit with the real spreadsheet, and how the importer handles them: [docs/dev-notes.md](docs/dev-notes.md).

## Repository layout

```
app/                      Pages: / (homepage), /courses/[slug], 404
components/               Header, SearchBar, DepartmentGrid, CourseCard, WeekNav, WeekContent,
                          MaterialCard, VideoEmbed, LockedMaterial, SharingBadge, …
lib/types.ts              Content model: Department → Course → Week → Material
lib/schema.ts             zod validation for the JSON files
lib/data.ts               The only module that reads data/ (swapped for Supabase later)
lib/visibility.ts         Sharing-mode and visibility rules (FR-5, FR-6, FR-9)
lib/search.ts             Course search (FR-1)
proxy.ts                  Real 404 status for unknown course URLs
data/departments.json     Departments
data/courses/*.json       One file per course (generated by the importer)
data/raw/*.csv            CSV exports of the team spreadsheet
scripts/import-syllabus.ts  CSV → JSON importer
scripts/check-a11y.mjs    axe-core accessibility check
supabase/schema.sql       Database schema for the next version
docs/                     Requirements, architecture, development notes, screenshots
```

## Material permissions

Instructors set different conditions for sharing. **Never commit course files (slides, PDFs, videos) to this repository.** Videos and open resources are linked or embedded from their original location. Restricted materials (AGU only) are shown as locked cards, and their links are not stored in this repository. From the Supabase version on, uploaded materials go into Supabase Storage, restricted ones into the private bucket only. Every published material must have a matching entry in the team's permission tracking sheet (NFR-4).

## Deploying

Import the GitHub repository in Vercel; no environment variables are needed in this version. Every push to `main` deploys.
