# Development notes

Problems we ran into while building the MVP, and how we solved them. Newest
sections at the bottom.

## Importing the syllabus spreadsheet (Week 3)

Source: the shared workbook `AGU_StudyHub_Syllabus_Template.xlsx` (Course
Overview, Weekly Syllabus, Resource Inventory, Biology Lab, Handoff Tracker,
Instructions). The three sheets we need are exported to CSV in `data/raw/` and
turned into `data/courses/<slug>.json` by `scripts/import-syllabus.ts`.

| # | Problem we found | How we solved it |
|---|---|---|
| 1 | **The workbook could not be downloaded by a script.** The SharePoint link needs an AGU Microsoft sign-in. | A team member downloaded a copy by hand. Only the CSV exports are committed; the `.xlsx` is in `.gitignore` because it also holds the permission tracking and handoff sheets. |
| 2 | **All courses share one "Weekly Syllabus" sheet**, stacked under each other, instead of one sheet per course. | The importer reads the whole sheet and filters rows by the course code. One CSV export covers every course. |
| 3 | **The header is not on the first line.** Each sheet starts with a merged title cell ("WEEKLY SYLLABUS \| TOPIC MAPPING") and an empty row. | The importer searches for the first row that contains the required column names instead of assuming line 1. Error messages give the real spreadsheet line number. |
| 4 | **Empty template rows.** The sheet still has 39 "Course 4", "Course 5", "Course 6" rows from the template, and one stray cell (`ex` in column S). | Rows whose course is empty or matches "Course N" are skipped and counted; columns without a header are ignored. |
| 5 | **The same course code is written two ways.** "PHYS101" in Course Overview, "PHYS 101" in Weekly Syllabus. | Codes are normalised to "LETTERS NUMBER" (`PHYS 101`) before matching. The URL slug is derived from it (`phys-101`). |
| 6 | **Hidden characters and capitals in course names.** "MICROBIOLOGY" starts with a non-breaking space (U+00A0), and all titles are in capitals ("PHYSICS I"). | Every cell is Unicode-normalised (NFC), non-breaking spaces become normal spaces, and all-capital titles are converted to title case while keeping Roman numerals ("Physics I"). |
| 7 | **Week numbers that are not numbers.** MBG 206 has "14-15" (two weeks of presentations) and "Finals"; BENG 427 has a week 15. | "14-15" becomes week 14 with the topic "Student Presentations (weeks 14–15)". "Finals" is skipped with a warning (exam period, not a teaching week). Weeks 1–16 are allowed, the same range as `schema.sql`. Any other non-number (e.g. a typo like "four") stops the import with an error. |
| 8 | **Subtopics and learning objectives are in one column**, e.g. `1D Kinematics, position, velocity (LO1, PhET Sim)`. | Codes in brackets become objectives (`LO1`), with ranges expanded (`LO4–6` → LO4, LO5, LO6). Other words inside those brackets, such as "PhET Sim", are resource hints, not objectives: they are reported, and the actual simulations are entered in the Resource Inventory. |
| 9 | **Inconsistent separators between subtopics.** PHYS 101 uses commas, MBG 206 and BENG 427 use semicolons (and commas inside one subtopic). | A cell is split on `;` or line breaks if it has any; only cells with neither are split on commas. |
| 10 | **Two links in one cell.** MBG 206 week 10 has two YouTube links separated by spaces; week 13 starts with a space. | The links cell is split on whitespace and each piece must be a full `http(s)` link. A broken link (e.g. `https://exa mple`) is now an error; at first the script silently cut it to `https://exa`, which a test with a broken file revealed. |
| 11 | **Permissions live in a different sheet from the weeks.** What the instructor approved ("Lecture videos", "Lecture slides", "Approved – Restricted") is only in Course Overview. | The importer derives each course's sharing mode from Permission Status (Approved → full, Approved – Restricted → agu-only, Partially Approved → syllabus-only, anything else → syllabus-only with a warning). Lecture-video placeholders and slide entries are only created when Course Overview approves them. For PHYS 101 the weekly sheet says "Lecture Video + Slide", but only videos are approved, so slides were not added (reported as a warning). |
| 12 | **MATH 151 has no rows in the weekly sheet.** | The course is created from Course Overview with an empty weeks list; the course page says the weekly plan is coming. No topics were made up. |
| 13 | **No course descriptions in the workbook.** | The JSON has `description: ""` and the page shows "Course description will be added from the official syllabus." A description typed into the JSON is kept on the next import; adding a "Description" column to Course Overview also works. |
| 14 | **A column name inside another column name.** The importer finds columns by name, and the pattern for "Source / Author" also matched "Re**source** Title", which comes first. The PhET simulations showed their own title as the source. We noticed it on the first screenshot of the course page. | Patterns are now anchored to the start of the header (`^source`). The source of every PhET simulation is now "PhET Interactive Simulations, University of Colorado Boulder". |
| 15 | **Learning objectives are only codes.** The sheet lists LO1–LO11 but not what each outcome says, and PHYS 101 week 9 also has "ALW". | The codes are shown as they are. The outcome statements must come from the official syllabi (open question for the MBG member). |

### Encoding and delimiters (checked in advance)

Our CSVs were exported as UTF-8. Excel on a Turkish Windows computer saves
"CSV (comma delimited)" in **Windows-1254** with **semicolons**, because the
comma is the decimal separator in Turkish. The importer tries strict UTF-8
first (and strips a byte-order mark), falls back to Windows-1254, and detects
`,` `;` or tab as the delimiter. We tested this by re-saving our CSVs as
Windows-1254 with semicolons and a multi-line cell: "Çisem Güneş Aktaş" and
"Mesude Biçer Çalışkan" came through correctly and the output was identical.

### Data-quality notes for the content team

- MBG 206 subtopics include deadlines from the 2025 syllabus ("project topic
  due 6 March 2025", "midterm 27 March 2025", "report due 8 May 2025"). They
  were imported as written; they should probably be removed from the sheet.
- MBG 206 weeks 9 and 10 link to the same YouTube video.
- The course title in the sheet is "Tissue Biomaterial Interaction"; the
  Week 3 report says "Tissue Biomaterial Interactions".
- The Resource Inventory sheet was empty. We added the 14 PhET simulation
  rows for PHYS 101 to `data/raw/resource-inventory.csv`; they should be
  copied into the shared sheet so the sheet stays the source of truth.

## Building the website (Week 3)

| # | Problem we found | How we solved it |
|---|---|---|
| 1 | **The Next.js version differs from most tutorials.** `create-next-app` installed Next.js 16.4 with Cache Components switched on. Page `params` and `searchParams` are Promises, and `dynamicParams` is not available. | We read the documentation bundled in `node_modules/next/dist/docs` before writing pages, and followed it. Every course page is prerendered with `generateStaticParams`; only the selected week reads `?week=` and streams in behind a `<Suspense>` boundary. |
| 2 | **Unknown courses returned "200 OK" instead of "404 Not Found".** `/courses/nope` showed our 404 page, but with status 200. With streaming, the page shell is sent (and the status fixed) before the "course not found" check runs, so search engines and link checkers would treat it as a real page. | `proxy.ts` checks the course slug before rendering starts and sends unknown slugs to the 404 page with a real 404 status. It also redirects wrong capitals (`/courses/PHYS-101` → `/courses/phys-101`). |
| 3 | **The course page was 1258 px wide on a 390 px phone.** The 14 week buttons in the horizontal bar stretched the whole page grid, so the page scrolled sideways. | A grid column sizes itself to its content by default. Setting the column to `minmax(0, 1fr)` lets the week bar scroll inside the screen instead. We now check every page for horizontal overflow at 390 px. |
| 4 | **Selecting a week on a phone scrolled the whole page.** We used `scrollIntoView()` to keep the selected week visible in the bar, but it also scrolls every parent, including the page itself. | Only the week bar is scrolled now (`list.scrollTo(...)`), and only when it actually overflows. |
| 5 | **Keyboard users had to press Tab 14 times to get past the week list.** | Only the current week is in the Tab order. Arrow keys, Home and End move between weeks (tested with Playwright: Tab → Week 3, ↓↓ → Week 5, Enter → `?week=5`). |
| 6 | **Restricted links must not leak to the browser.** Next.js sends the props of client components to the browser, so passing a whole course to the search or week navigation would also send material links. | Client components only receive codes, titles and week topics. Locked AGU-only cards receive title, type, source and licence, never the link. |
| 7 | **No high-fidelity mockups in the repository yet.** | We followed the Week 2 wireframes (layout, sections, labels) with the AGU crimson / white / gray palette. Colours are Tailwind theme tokens, so the style guide can be applied in one place. All text/background pairs are at least 7:1 contrast; axe-core reports 0 WCAG 2.1 AA violations. |

## Moving to Supabase and the admin panel (Week 4)

| # | Problem we found | How we solved it |
|---|---|---|
| 1 | **AGU-only links could leak through the public API key.** The website never shows them, but the publishable key is sent to every browser, and anyone can use it to query Supabase directly. Row-level security works per row, not per column, so it cannot show a locked card's title while hiding its link. | Visitors read materials through a database view, `public_material`. It returns AGU-only rows for the locked cards but always with an empty link and file path. Tested with the public key against the live project: 12 AGU-only rows, 0 links. Their uploaded files go to a private storage bucket. |
| 2 | **Uploads cannot go through the website's server.** Next.js server actions accept 1 MB by default and Vercel functions about 4.5 MB, while slides are often bigger. | The browser uploads the file straight to Supabase Storage with the admin's session (storage policies check `is_admin()`), then sends only the file's path to the server action. |
| 3 | **Course pages did not update after an edit in `/admin`.** The edit was saved, but the public page kept the old content. The server log said Next.js "encountered uncached or runtime data during prerendering". The page read its URL parameter (`params`) outside a `<Suspense>` boundary: fine when pages were only built once (Week 3), but after `updateTag` Next.js must prerender them again and refused. An end-to-end test caught this; `next dev` showed the exact line. | The course body (everything that depends on the slug) now streams inside `<Suspense>` with a skeleton. The header and footer stay in the instant shell. |
| 4 | **"Date.now() while prerendering" on `/admin`.** The Supabase sign-in client reads the clock when it starts, which Next.js 16 does not allow while it prerenders or prefetches a page. | `await connection()` before creating the client, so it only runs for a real request. |
| 5 | **Forms lost what the admin typed when saving failed.** React 19 clears a `<form action={…}>` after every submit, including when the server answers with an error such as "The source is required". | The admin forms submit with `onSubmit` + `startTransition`, so the fields keep their values and the error appears next to the button. |
| 6 | **The Supabase CLI could not log in from Claude Code.** `supabase login` needs a real terminal to open the browser. Passing the access token on the command line would have put it in the chat log. | The team member ran `npx supabase login` in their own terminal; the CLI stores the login on that computer. |
| 7 | **`db push` pushed nowhere.** In CLI version 3, `supabase db push` targets a local database unless told otherwise. | `npx supabase db push --remote` for the hosted project; we always run `--dry-run` first to see which migrations it would apply. |
| 8 | **The generated `config.toml` would have changed unrelated settings.** `supabase init` writes defaults, and `config push` would have turned off two-factor sign-in, shortened sign-in codes from 8 to 6 digits and changed the connection pool, as well as setting the redirect address we wanted. | We ran `npx supabase config diff` first and changed `config.toml` to match the hosted project, until the diff showed only the redirect address and the email subjects. |
| 9 | **The local test database did not start.** `supabase start` copies the service versions of the linked project, and there is no Docker image for its PostgREST version (`v17.1`). | For local testing we moved `supabase/.temp/rest-version` aside, so the CLI used its own default version, then put it back. |
| 10 | **We could not test sign-in against the real project** without reading a team member's email. | The admin panel was tested end to end against a local Supabase in Docker, which catches all emails in a test mailbox (Mailpit). The Playwright test covers: sign-in with a wrong and a right code, a non-admin account, editing a course, adding a link, uploading a file as AGU-only, making it public (the file moves bucket and downloads), hiding it (the file is no longer public), deleting, adding and deleting a week, the change log and signing out. 28 of 29 checks passed on the run after the fixes above. The one failure was a mistake in the test itself (it searched for "E2E " and found the test description); checked by hand instead. axe-core reports 0 violations on the admin pages at 390 and 1280 px. |
| 11 | **A test looked for the wrong error message.** The check for `[role=alert]` found Next.js's route announcer, an invisible element that reads the page title to screen readers, instead of our form error. | Tests look for `form [role=alert]`. |
| 12 | **Slow first page loads on the live site.** Course pages took 4–7 s on the first request and 0.6–1.1 s afterwards. The Supabase project had been created in Mumbai (`ap-south-1`, the dashboard's suggestion), and Vercel runs server functions in Washington (`iad1`) unless told otherwise, so every uncached database read crossed two continents. | `vercel.json` sets the function region to Frankfurt (`fra1`). A Supabase project cannot change region; moving it to Frankfurt (`eu-central-1`) means creating a new project and running the same `db push` / `config push` commands. |
| 13 | **`config push` was refused: "Email template modification is not available for free tier projects using the default email provider."** The whole sign-in settings update is one request, so the redirect address was not saved either. We also learned that Supabase's built-in sender only delivers to members of the project's Supabase organization. | The custom template is switched off in `config.toml` (kept in `supabase/templates/` for later), so the push only changes the site address and redirect URLs. Admins sign in with the link in Supabase's default email, opened in the same browser (it carries a PKCE code that `/auth/callback` exchanges). Team members are invited to the Supabase organization. Before student sign-in we need our own SMTP server. |
| 14 | **Our own email sender.** To lift the free sender's limits we connected a team Gmail account through Gmail's SMTP server with an app password, entered only in the Supabase dashboard. `config diff` showed the host as `smtp.google.com`, which does not answer on the SMTP port (checked with `openssl s_client`); the right host is `smtp.gmail.com`. | Host corrected in the dashboard. The custom template is switched on again. Tested against a local Supabase: the link opened in a separate browser with no cookies (like a phone) signs in an admin, and a first-time address gets the same email and the "No admin access" page. Codes are 8 digits, like the hosted project. |
