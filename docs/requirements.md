# Technical Requirements — v1 (MVP)

_Source: Implementation Process – Week 2, Group 8._


Based on the survey findings, the conditions set by instructors, the
PHYS 101 syllabus mapping and the low-fidelity wireframes, the Computer
Engineering members defined the technical requirements for the first
version (minimum viable product) of AGU StudyHub. These requirements
will guide the development work in Week 3. Each requirement is linked to
the finding it comes from.

## A. Functional Requirements (what the platform must do)

| **ID** | **Requirement**                                                                                                                                                                                                                                                                           | **Based on**                                                                |
|--------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------|
| FR-1   | Students can search courses by course code or name (e.g., PHYS 101) and browse courses by department.                                                                                                                                                                                     | Homepage wireframe                                                          |
| FR-2   | Each course page shows the course description and a week-by-week view (up to 14 weeks) with the topic, subtopics and learning objectives of each week.                                                                                                                                    | PHYS 101 syllabus mapping; students’ preference for weekly organisation     |
| FR-3   | Each week is split into three sections: Instructor Materials, Lab Content (shown only for courses with labs) and External OER Resources.                                                                                                                                                  | Course page wireframe; different lecture/lab formats across departments     |
| FR-4   | Every material shows its type (slides, video, syllabus, reading, lab explanation, OER), its source and its licence or permission note.                                                                                                                                                    | Instructor conditions; OER licence requirements                             |
| FR-5   | Restricted materials (e.g., Microbiology slides) are visible only to users signed in with an AGU e-mail address (@agu.edu.tr) and are never publicly accessible.                                                                                                                          | Microbiology instructor’s condition                                         |
| FR-6   | A course can be published in “syllabus-only” mode, showing the description and weekly topics without any files.                                                                                                                                                                           | Bioengineering instructor’s condition                                       |
| FR-7   | Lecture videos are embedded from their original location (e.g., YouTube or the instructor’s link) instead of being re-uploaded.                                                                                                                                                           | Calculus instructor’s permission; 46.9% of students want lecture recordings |
| FR-8   | Admins (team members) manage all course data through an admin interface, without changing code: create, edit and delete departments, courses, weeks and materials; reorder weeks and materials; upload files or add links; and change a course’s sharing mode or a material’s visibility. | Content workflow between MBG and CE members                                 |
| FR-9   | An editor can hide or remove a material immediately if an instructor withdraws or changes permission.                                                                                                                                                                                     | Permission tracking sheet                                                   |
| FR-10  | Admins can import a course’s weekly structure in bulk from the shared syllabus and permission tracking spreadsheet (CSV), and export it back.                                                                                                                                             | PHYS 101 syllabus mapping; permission tracking sheet                        |

## B. Non-Functional Requirements (how well the platform must work)

| **ID** | **Requirement**       | **Target / Measure**                                                                                                                                  |
|--------|-----------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------|
| NFR-1  | Responsive design     | Usable on phone, tablet and desktop screen sizes                                                                                                      |
| NFR-2  | Performance           | Course pages load in about 2 seconds or less on a normal campus connection                                                                            |
| NFR-3  | Security and privacy  | HTTPS only; restricted files kept in private storage and opened through short-lived signed links; no student data collected beyond the sign-in e-mail |
| NFR-4  | Permission compliance | No material is published without a matching record in the permission tracking sheet                                                                   |
| NFR-5  | Accessibility         | Readable colour contrast, alternative text for images, keyboard navigation (WCAG 2.1 AA as the target)                                                |
| NFR-6  | Maintainability       | Course content is stored as structured data, so a new course can be added without changing the code                                                   |
| NFR-7  | Cost                  | Prototype runs on free tiers of the chosen services                                                                                                   |

## C. Proposed Technology Stack

| **Layer**          | **Proposed choice**                                                       | **Reason**                                                                                       |
|--------------------|---------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------|
| Development method | Claude Code (AI-assisted development), Git and GitHub for version control | Chosen in Week 2; lets both CE members work on the same codebase and review each other’s changes |
| Frontend           | Next.js (React) with TypeScript and Tailwind CSS                          | Reusable components fit the flexible weekly module; easy to make responsive                      |
| Database           | Supabase (PostgreSQL)                                                     | Relational structure fits the course → week → material hierarchy                                 |
| Authentication     | Supabase Auth, limited to @agu.edu.tr e-mail addresses                    | Needed for restricted materials (FR-5)                                                           |
| File storage       | Supabase Storage with one public and one private bucket                   | Separates open materials from restricted ones (NFR-3)                                            |
| Hosting            | Vercel (free tier)                                                        | Simple deployment directly from GitHub; free for a prototype                                     |

## D. Content Data Structure

To organise the materials collected by the team, the platform will store
content in four connected levels:

**• Department:** name (e.g., Physics, Molecular Biology and Genetics).

**• Course:** course code, title, department, instructor, short
description and sharing mode (full, AGU-only or syllabus-only).

**• Week:** week number, main topic, subtopics and learning objectives.

**• Material:** title, type, section (instructor / lab / OER), link or
file, source, licence or permission note, and visibility (public,
AGU-only or hidden).

This structure matches the shared course information and permission
tracking sheet, so the data collected this week can be imported directly
into the platform in Week 3.


## E. Implementation status (Week 4: Supabase and admin panel)

Week 3 built the first version with the content in JSON files. In Week 4 the content moved to
Supabase (PostgreSQL + Storage + Auth) and the team got an admin panel at `/admin`.
✅ done · 🟡 partly done or stubbed · ⏳ planned

| **ID** | **Status** | **What exists in this version** | **Still to do** |
|--------|------------|---------------------------------|-----------------|
| FR-1   | ✅ | Live search on the homepage; "phys101", "PHYS 101", "physics" and "Physics 1" all find PHYS 101. Department cards list their courses. Course pages have a header search. | |
| FR-2   | 🟡 | Course description field, 14-week navigation (`?week=3` links), topic, subtopics and learning objectives for every imported week. | Descriptions and the full learning-outcome statements are not in the spreadsheet yet; objectives currently show their codes (LO1, LO2…). |
| FR-3   | ✅ | Instructor Materials, Lab Content (only when `hasLab`) and External OER Resources sections in every week. | No course has lab hours in the spreadsheet yet, so no Lab section is visible. |
| FR-4   | ✅ | Every material shows its type, source and licence/permission note; the importer rejects resources without them. | |
| FR-5   | ✅ | AGU-only materials (MBG 206 slides) are shown as locked cards with **Sign in to open**. Students sign in at `/signin` with their @agu.edu.tr address (a one-time code by email, the same sign-in as `/admin`); other addresses are refused before any email is sent. The cached course page never contains the link: Open goes to `/materials/<id>`, which checks the sign-in and then forwards to the link, or to a signed link to the private file that works for 5 minutes. The database enforces it too: anonymous visitors and non-AGU accounts get the rows without any link, and only AGU accounts may sign AGU-only files (not hidden or deleted ones). | |
| FR-6   | ✅ | Syllabus-only mode (BENG 427): description and weekly topics only, with a note that materials are not shared at the instructor's request. | |
| FR-7   | ✅ | Videos are embedded from YouTube (privacy-enhanced youtube-nocookie.com) and never re-hosted; "video coming soon" placeholder when there is no link yet. | PHYS 101 and MATH 151 video links still to be collected. |
| FR-8   | ✅ | `/admin` (team members sign in with a one-time code sent by email): create courses by hand or import them from the team spreadsheet (.xlsx or CSV, with a preview and the same checks as the command-line importer); edit a course's code, department, title, instructor, description, lab flag, sharing mode and published state; delete courses (with their files); add, rename and delete departments; add, edit and delete weeks (always shown in week order); add, edit, move between weeks, reorder and delete materials, either as a link, an uploaded file (up to 50 MB) or "coming soon"; change visibility. Changes appear on the website immediately (see dev-notes, Week 4 #17 for a rare exception of about a minute). Every change to courses, weeks and materials is logged with who made it. | |
| FR-9   | ✅ | In `/admin`, setting a material to "Hidden" or deleting it removes it from the website immediately; an uploaded file is moved to the private bucket (hidden) or deleted. | |
| FR-10  | 🟡 | Import: `npm run import:syllabus` turns the CSV exports of the spreadsheet into course JSON, with validation and clear errors; `npm run export:seed` turns that into SQL for Supabase, skipping courses that already exist. | ⏳ Export back to CSV; import from the admin interface. |

| **ID** | **Status** | **Evidence in this version** |
|--------|------------|------------------------------|
| NFR-1  | ✅ | Layouts checked at 390 px (phone) and 1280 px (desktop); week selector becomes a horizontal bar on phones; no horizontal page scrolling. |
| NFR-2  | ✅ | Pages are prerendered and cached. Live site measured from Turkey (11 Dec 2026), after moving the database and server functions to Frankfurt: 0.3–0.8 s per course page, including the first request (before the move: 4–7 s on first requests). Week 3 lab measurement on a simulated 10 Mbit/s, 40 ms connection: 0.25 s to first paint, 1.9 s for a page with a YouTube player. |
| NFR-3  | 🟡 | Row-level security in the database: anonymous visitors can read only published content and cannot write anything; only addresses in the `admin_user` table can edit. AGU-only and hidden files are in a private bucket. The secret Supabase key is not used by the app at all. Only admins' sign-in emails are stored. Deployed on Vercel at https://agu-studyhub.vercel.app with HTTPS only (HTTP redirects, HSTS header). Signed links for students still to do. |
| NFR-4  | 🟡 | Every material needs a source and a licence/permission note, in the importer and in `/admin`. The change log records who added, changed or removed each material and when. The tracking sheet itself is not linked automatically. |
| NFR-5  | ✅ | axe-core finds 0 WCAG 2.1 A/AA violations on every page type at both widths (`npm run check:a11y`); keyboard week navigation; visible focus; all text contrast ≥ 7:1. |
| NFR-6  | ✅ | Weeks and materials are added in `/admin`; a new course is a row in the spreadsheet + `npm run import:syllabus` + `npm run export:seed`; no code changes. |
| NFR-7  | ✅ | Runs on the Supabase free plan (500 MB database, 1 GB file storage, 50 MB per file) and the Vercel free (Hobby) plan. Videos stay on YouTube. A free Supabase project pauses after a week without visits and is resumed from its dashboard. |
