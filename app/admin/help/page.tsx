import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "How to use the admin panel · AGU StudyHub" };

/** Help for team members who use the panel now and then (static; behind the admin sign-in like all of /admin). */
export default function HelpPage() {
  const topics: [string, string][] = [
    ["rules", "Before you publish anything"],
    ["slides", "Add slides or a PDF to a week"],
    ["video", "Add a video or a website link"],
    ["fix", "Change, hide or delete a material"],
    ["order", "Change the order of materials"],
    ["weeks", "Change a week's topic"],
    ["course", "Add a new course"],
    ["publish", "Put a course on the website, or take it off"],
    ["signin", "Signing in"],
  ];
  return (
    <div className="max-w-3xl space-y-8">
      <div>
        <p className="text-sm">
          <Link href="/admin" className="text-crimson-700 underline">
            ← Back to the admin panel
          </Link>
        </p>
        <h1 className="mt-2 text-2xl font-bold text-stone-900">How to use the admin panel</h1>
        <p className="mt-1 text-stone-700">Short answers for the things you will do most. Each takes a minute.</p>
        <nav aria-label="Topics" className="mt-4 rounded-lg border border-stone-200 bg-white p-4">
          <ul className="grid gap-1 text-sm sm:grid-cols-2">
            {topics.map(([id, title]) => (
              <li key={id}>
                <a href={`#${id}`} className="text-crimson-700 underline">
                  {title}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </div>

      <Topic id="rules" title="Before you publish anything">
        <p>Only share what the instructor has allowed. Check the permission tracking sheet first.</p>
        <ul>
          <li>
            Every material needs <strong>Made by</strong> and <strong>Permission</strong>. Both are shown to students.
          </li>
          <li>
            If you are not sure, choose <strong>Nobody (hidden)</strong> under &quot;Who can see it&quot;. It is saved
            but not shown, and you can change it later.
          </li>
          <li>
            The instructor&apos;s own slides and recordings in an &quot;AGU students only&quot; course must be{" "}
            <strong>AGU students only</strong>.
          </li>
        </ul>
      </Topic>

      <Topic id="slides" title="Add slides or a PDF to a week">
        <ol>
          <li>On the admin home page, click the course.</li>
          <li>Find the week (use &quot;Go to week&quot; at the top) and press <strong>+ Add material</strong>.</li>
          <li>Type a title students will understand, e.g. &quot;Lecture slides: week 3&quot;.</li>
          <li>Under &quot;The file or link&quot;, keep <strong>Upload a file</strong> and choose the file (up to 50 MB).</li>
          <li>Check &quot;Who can see it&quot;, fill in Made by and Permission, and press <strong>Add material</strong>.</li>
        </ol>
        <p>It is on the website at once. A green &quot;Saved&quot; shows which one you added.</p>
      </Topic>

      <Topic id="video" title="Add a video or a website link">
        <p>
          Videos are too large to upload here. Put them on YouTube (&quot;Unlisted&quot; is fine) or use an existing
          YouTube video.
        </p>
        <ol>
          <li>Open the video or website and copy the address from the browser&apos;s address bar.</li>
          <li>
            In the week, press <strong>+ Add material</strong>, choose <strong>A link</strong>, and paste it.
          </li>
          <li>Fill in the rest and press <strong>Add material</strong>. YouTube videos play right on the course page.</li>
        </ol>
        <p>
          Recording not ready yet? Choose <strong>Not ready yet</strong>: students see &quot;coming soon&quot;, and you
          edit it later to add the link.
        </p>
      </Topic>

      <Topic id="fix" title="Change, hide or delete a material">
        <ul>
          <li>
            <strong>Edit</strong> changes anything, including the file or the week.
          </li>
          <li>
            The instructor withdrew permission? Edit it and choose <strong>Nobody (hidden)</strong>. It disappears from
            the website at once.
          </li>
          <li>
            <strong>Delete</strong> takes it off the website. Deleted by mistake? Press <strong>Undo</strong> in the
            message, or <strong>Restore</strong> under &quot;Recently deleted&quot; at the bottom of the course page.
          </li>
        </ul>
      </Topic>

      <Topic id="order" title="Change the order of materials">
        <p>
          In a week, materials are listed in the same order as on the website. Press <strong>↑</strong> or{" "}
          <strong>↓</strong> next to a material to move it one place.
        </p>
      </Topic>

      <Topic id="weeks" title="Change a week's topic">
        <p>
          Under the week&apos;s materials, open <strong>Edit week … or delete it</strong>, change the topic,
          subtopics or learning objectives, and press <strong>Save week</strong>. New weeks are added at the bottom of
          the course page.
        </p>
      </Topic>

      <Topic id="course" title="Add a new course">
        <ul>
          <li>
            <strong>It is in the team spreadsheet:</strong> on the admin home page press{" "}
            <strong>Import from spreadsheet</strong>, choose the spreadsheet, press <strong>Check the file</strong>,
            tick the course and press <strong>Create</strong>. Its weeks and materials are created too. If it shows a
            problem, the message names the spreadsheet tab and row to fix.
          </li>
          <li>
            <strong>By hand:</strong> press <strong>+ New course</strong>, fill in the form, then add weeks and
            materials.
          </li>
          <li>
            The department is missing from the list? Add it under <strong>Departments</strong> first.
          </li>
        </ul>
      </Topic>

      <Topic id="publish" title="Put a course on the website, or take it off">
        <p>
          New courses are <strong>drafts</strong>: students cannot see them. At the top of the course page, press{" "}
          <strong>Publish course</strong> when it is ready. <strong>Take off the website</strong> hides it again
          without deleting anything.
        </p>
        <p>
          &quot;Delete this course&quot; at the very bottom removes everything for good, so use it only for a course
          added by mistake.
        </p>
      </Topic>

      <Topic id="signin" title="Signing in">
        <ul>
          <li>Enter your email address. You get an email with a code; type it in, or press the link in the email.</li>
          <li>Nothing arrived? Check the spam folder. You can ask for a new email after a minute.</li>
          <li>&quot;No admin access&quot;? Your address is not on the admin list yet; ask the team member who manages the website.</li>
        </ul>
      </Topic>
    </div>
  );
}

function Topic({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-heading`}
      className="scroll-mt-4 rounded-lg border border-stone-200 bg-white p-5 text-stone-800 [&_li]:mt-1 [&_ol]:mt-2 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:mt-2 [&_ul]:mt-2 [&_ul]:list-disc [&_ul]:pl-5"
    >
      <h2 id={`${id}-heading`} className="text-lg font-bold text-stone-900">
        {title}
      </h2>
      {children}
    </section>
  );
}
