# Week 3 report: draft of the Computer Engineering parts

_Draft for Akın and Züheyr to edit and split. Written in the style of the Week 2 report. Figure numbers follow the current Week 3 document (note: it uses "Figure 6" twice)._

---

## Check Section 1 against what was built

Section 1 of the Week 3 report mostly matches the website, but these points should be corrected or completed before submitting:

- **MATH 151.** Section 1 says we "structured the syllabus information for Calculus (MATH 151)", but the shared spreadsheet has no weekly rows for MATH 151. The website shows MATH 151 with its course information and a "weekly plan coming soon" message. Either add the MATH 151 weeks to the spreadsheet (then run `npm run import:syllabus`) or change the sentence.
- **High-fidelity design.** The website follows the Week 2 low-fidelity wireframes and the agreed colour palette (AGU crimson, white, neutral gray). Furkan's high-fidelity mockups and style guide are not in the repository yet, so the site does not yet use their exact typography and button styles.
- **Correct as written:** AGU-branded homepage with search bar and department categories; PHYS 101 page with 14-week navigation, video placeholders and PhET simulation links; the PHYS 101 syllabus moved from Excel to structured JSON files; modular React/Next.js components on GitHub.

---

## 2. Contributions During Week 3

**Computer Engineering (Akın Aslanoğlu & Züheyr Temel):**
As planned, we used Claude Code to build the first working version of AGU StudyHub with Next.js, TypeScript and Tailwind CSS, and managed every step on GitHub with a separate branch and clear commit messages (Figure 6). The homepage has an AGU-branded header, a search bar that filters courses while the user types, so "phys101", "PHYS 101" and "physics" all find Physics I, and department categories that list their courses (Figure 2). Each course has its own page with the course code, department, instructor, a sharing-mode label and a 14-week navigation, shown as a sidebar on computers and as a horizontal bar on phones. For the selected week, the page shows the topic, subtopics and learning objectives, followed by three sections: Instructor Materials, Lab Content (only for courses with labs) and External OER Resources. Every material shows its type, source and licence or permission note. Lecture videos are embedded from YouTube through its privacy-enhanced player instead of being uploaded again; where we do not have the link yet, a "video coming soon" placeholder is shown. For PHYS 101 we added 14 links to 12 different PhET simulations from the University of Colorado Boulder (CC BY 4.0) to the weeks they fit, such as Vector Addition for week 3 and Projectile Motion for week 4.

The website respects the conditions set by each instructor. The Microbiology (MBG206) slides appear as locked cards marked "Available to AGU students", and their link is never shown, until sign-in with an AGU e-mail address is added. The public YouTube videos recommended by the instructor stay visible. The Tissue Biomaterial Interaction course (BENG427) shows only its weekly topics, with a note that materials are not shared at the instructor's request.

Instead of typing the course content into the website by hand, we wrote an import program that reads the CSV exports of our shared syllabus and permission tracking spreadsheet and creates one structured data file per course. It checks every row and reports clear errors, for example a missing topic or a broken link, with the line number in the spreadsheet. It also decides each course's sharing mode from the permission status recorded in the spreadsheet. We imported PHYS 101, MBG206, BENG427 and MATH 151 this way. Finally, we tested the prototype on phone and desktop screen sizes and checked it with an automatic accessibility tool (axe-core), which found no WCAG 2.1 AA problems. We also documented the requirements status, the system architecture and the development problems in the repository.

> Suggested split (Week 1 roles): **Akın** (platform and tools): project setup, homepage, course page layout, week navigation, design and accessibility checks. **Züheyr** (content structure and data): data model, spreadsheet import program, course data files, sharing and visibility rules. Adjust to what each of you actually did.

**Figure 2. First Version of AGU StudyHub.** Use `docs/screenshots/homepage.png`, `phys-101-week-1.png` and `phys-101-mobile.png`. Optional: `mbg-206-week-3.png` (locked slides next to a public video) and `beng-427-syllabus-only.png`.

**Figure 6. Technical Development Progress.** A screenshot of the GitHub commit history (Insights → Network, or the commits list on `main`) showing the feature branches: scaffold, data model, homepage, course page, design polish, documentation.

---

## 4. What obstacles did we meet, and how did we handle them?

**2. Integration of Course Content into the Platform**
Moving the course information from our Excel spreadsheet into the website was harder than expected, because the spreadsheet was made for people to read, not for a program. All courses were listed in one "Weekly Syllabus" sheet with a title row above the column headers and many empty template rows ("Course 4", "Course 5"). The same course code was written in two ways ("PHYS101" and "PHYS 101"), one course name contained an invisible non-breaking space, and the course titles were in capital letters. Some week cells were not numbers ("14-15" for two weeks of presentations, "Finals"), subtopics and learning objectives shared one column, and one cell contained two video links. We handled this by writing an import program that cleans and checks the data instead of copying it by hand: it finds the header row itself, skips template rows, normalises course codes and text, separates the learning-objective codes (e.g. LO1, LO2) from the subtopics, and stops with a clear error message for broken rows. Because Excel on Turkish computers saves CSV files in a different encoding and with semicolons, the program also reads that format, so Turkish characters such as ş, ğ and ı are kept. Some information is still missing from the spreadsheet: course descriptions, the full text of the learning outcomes, and the MATH 151 weekly plan. The website shows clear "coming soon" messages for these instead of invented content.

**3. Website Development and Design Challenges**
The newest version of Next.js that we used works differently from most online tutorials, so we read its official documentation before building the pages. During testing we found three problems and fixed them. First, a page for a course that does not exist showed our "not found" page but reported success (status 200) to the browser; we added a check that runs before the page is built, so it now returns a correct 404. Second, on a 390-pixel phone screen, the 14 week buttons made the whole course page 1,258 pixels wide and it scrolled sideways; we fixed the page layout so that only the week bar scrolls. Third, keyboard users had to press Tab 14 times to get past the week list; now only the selected week is in the Tab order and the arrow keys move between weeks. We also made sure that links to AGU-only materials are never sent to the browser. Because the high-fidelity mockups were not ready when we started coding, we built the pages from the low-fidelity wireframes and kept all colours in one place, so the final style guide can be applied quickly.

---

## 5. What are our goals for next week?

**Computer Engineering (Akın Aslanoğlu & Züheyr Temel):**
In Week 4 we will test the prototype with AGU students and improve it based on their feedback. First, we will publish the website on Vercel so that testers can open it on their own phones and computers. Together with Merve and Furkan, we will prepare a short test with 5–8 students from different departments. Each student will complete a few tasks, for example finding PHYS 101 by searching, opening the week 5 simulation, and explaining why the Microbiology slides are locked. They will then answer a short questionnaire about clarity and usefulness. We will record whether each task was completed and how long it took, and collect the problems students mention in a list on GitHub, so we can fix the most important ones during the week. We will also update the course data when the content team adds the missing course descriptions, learning-outcome statements, the MATH 151 weekly plan and the PHYS 101 and MATH 151 video links, and apply Furkan's style guide to the website. If time allows, we will start setting up the Supabase database and AGU e-mail sign-in, which are needed for the restricted Microbiology slides.
