/**
 * The syllabus importer: turns the team spreadsheet (AGU_StudyHub_Syllabus_Template.xlsx,
 * or CSV exports of its sheets) into Course objects. No file access here, so
 * the same checks run in the command-line script (scripts/import-syllabus.ts,
 * writes data/courses/*.json) and in the admin panel (Import from spreadsheet).
 *
 * Sheets:
 *   Course Overview     code, title, department, instructor, permission status,
 *                       approved materials
 *   Weekly Syllabus     one row per course week
 *   Resource Inventory  (optional) extra materials such as OER links and PhET
 *                       simulations
 *
 * See docs/dev-notes.md for the spreadsheet quirks this handles.
 */
import { CourseSchema, formatIssues } from "../schema";
import type {
  Course,
  Department,
  Material,
  MaterialSection,
  MaterialType,
  SharingMode,
  Visibility,
  Week,
} from "../types";

// ---------------------------------------------------------------------------
// Problems are collected per course so one bad row does not hide the others.

export class ImportProblems {
  errors: string[] = [];
  warnings: string[] = [];
  error(where: string, message: string) {
    this.errors.push(`${where}: ${message}`);
  }
  warn(where: string, message: string) {
    this.warnings.push(`${where}: ${message}`);
  }
  /** Repeated per-week warnings are grouped into one line listing the weeks. */
  private groups = new Map<string, number[]>();
  warnForWeek(message: string, week: number) {
    this.groups.set(message, [...(this.groups.get(message) ?? []), week]);
  }
  flushGroups() {
    for (const [message, weeks] of this.groups) {
      this.warnings.push(`week${weeks.length > 1 ? "s" : ""} ${weeks.join(", ")}: ${message}`);
    }
    this.groups.clear();
  }
}

// ---------------------------------------------------------------------------
// CSV reading

/**
 * Excel on a Turkish Windows machine saves "CSV (comma delimited)" in
 * Windows-1254, and "CSV UTF-8" with a byte-order mark. Try strict UTF-8
 * first and fall back to Windows-1254 so ş, ğ, ı, İ survive either way.
 */
export function decodeCsvBytes(bytes: Uint8Array): { text: string; encoding: string } {
  try {
    const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    return { text: text.replace(/^﻿/, ""), encoding: "utf-8" };
  } catch {
    return { text: new TextDecoder("windows-1254").decode(bytes), encoding: "windows-1254" };
  }
}

/** Turkish-locale Excel uses ";" as the list separator, so detect it. */
export function detectDelimiter(text: string): string {
  const sample = text.split(/\r?\n/).filter((l) => l.trim()).slice(0, 10);
  const candidates = [",", ";", "\t"];
  let best = ",";
  let bestCount = -1;
  for (const d of candidates) {
    let count = 0;
    for (const line of sample) {
      let quoted = false;
      for (const ch of line) {
        if (ch === '"') quoted = !quoted;
        else if (ch === d && !quoted) count++;
      }
    }
    if (count > bestCount) {
      best = d;
      bestCount = count;
    }
  }
  return best;
}

/** RFC 4180 parser: quoted fields may contain the delimiter, "" and line breaks. */
export function parseCsv(text: string, delimiter = ","): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        quoted = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      quoted = true;
    } else if (ch === delimiter) {
      row.push(field);
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }
  if (field !== "" || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

/** A sheet as rows of cells, all text: a CSV file or one sheet of an .xlsx workbook. */
export interface Sheet {
  /** Shown in messages: the CSV file name or the workbook sheet name. */
  name: string;
  rows: string[][];
}

interface Table {
  name: string;
  /** Data rows with their 1-based line number in the spreadsheet. */
  rows: { line: number; get: (col: string) => string }[];
  has: (col: string) => boolean;
  /** True when two logical columns are the same spreadsheet column. */
  sameColumn: (a: string, b: string) => boolean;
}

type ColumnSpec = { columns: Record<string, RegExp>; required: string[] };

/**
 * The sheets start with a merged title row ("WEEKLY SYLLABUS | TOPIC
 * MAPPING") and a blank row, so the header is not on line 1. Find the first
 * row that contains every required column instead. Null when there is none.
 */
function findTable(sheet: Sheet, { columns, required }: ColumnSpec): Table | null {
  const grid = sheet.rows;
  for (let r = 0; r < grid.length; r++) {
    const header = grid[r].map((h) => clean(h ?? "").toLowerCase());
    const index: Record<string, number> = {};
    for (const [name, pattern] of Object.entries(columns)) {
      const i = header.findIndex((h) => pattern.test(h));
      if (i >= 0) index[name] = i;
    }
    if (!required.every((name) => name in index)) continue;

    const rows = grid
      .slice(r + 1)
      .map((cells, k) => ({
        line: r + 2 + k,
        get: (col: string) => (col in index ? (cells[index[col]] ?? "") : ""),
        empty: cells.every((c) => !clean(c ?? "")),
      }))
      .filter((row) => !row.empty);
    return {
      name: sheet.name,
      rows,
      has: (col) => col in index,
      sameColumn: (a, b) => a in index && index[a] === index[b],
    };
  }
  return null;
}

function readTable(sheet: Sheet, spec: ColumnSpec): Table {
  const table = findTable(sheet, spec);
  if (!table) {
    throw new Error(`${sheet.name}: could not find a header row with the columns ${spec.required.join(", ")}`);
  }
  return table;
}

// ---------------------------------------------------------------------------
// Text helpers

/** Normalise Unicode, turn non-breaking spaces into spaces, collapse runs of spaces. */
export function clean(value: string): string {
  return value
    .normalize("NFC")
    .replace(/[   ]/g, " ")
    .replace(/[ \t]+/g, " ")
    .replace(/ *\r?\n */g, "\n")
    .trim();
}

/** "PHYS101", "phys 101", "PHYS 101" → "PHYS 101". */
export function normaliseCode(value: string): string {
  const compact = clean(value).toUpperCase().replace(/\s+/g, "");
  const m = compact.match(/^([A-Z]{2,5})(\d{3}[A-Z]?)$/);
  return m ? `${m[1]} ${m[2]}` : clean(value).toUpperCase();
}

export function slugify(value: string): string {
  return clean(value)
    .toLocaleLowerCase("tr")
    .replace(/ı/g, "i")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

const SMALL_WORDS = new Set(["a", "an", "and", "of", "the", "in", "on", "for", "to", "with"]);
const ROMAN = /^(I|II|III|IV|V|VI)$/;

/** The overview sheet has titles in capitals ("PHYSICS I"); make them readable. */
export function titleCase(value: string): string {
  const text = clean(value);
  if (text !== text.toUpperCase()) return text; // already mixed case: keep as typed
  return text
    .split(" ")
    .map((word, i) => {
      if (ROMAN.test(word)) return word;
      const lower = word.toLocaleLowerCase("en");
      if (i > 0 && SMALL_WORDS.has(lower)) return lower;
      return lower.charAt(0).toLocaleUpperCase("en") + lower.slice(1);
    })
    .join(" ");
}

// ---------------------------------------------------------------------------
// Week, subtopic and objective parsing

/**
 * Week cells hold "1"…"15", but also "14-15" (a two-week block) and
 * "Finals" (exam period, not a teaching week).
 */
export function parseWeek(value: string): { number: number; span?: string } | null {
  const text = clean(value);
  let m = text.match(/^(\d{1,2})(?:\.0+)?$/);
  if (m) return { number: Number(m[1]) };
  m = text.match(/^(\d{1,2})\s*[-–—]\s*(\d{1,2})$/);
  if (m) return { number: Number(m[1]), span: `${m[1]}–${m[2]}` };
  return null;
}

/** "LO4–6" → LO4, LO5, LO6. Other short codes (e.g. "ALW") are kept as they are. */
function expandObjectiveCode(token: string): string[] {
  const m = token.match(/^LO\s*(\d+)\s*[-–—]\s*(?:LO\s*)?(\d+)$/i);
  if (m) {
    const from = Number(m[1]);
    const to = Number(m[2]);
    if (to >= from && to - from < 20) {
      return Array.from({ length: to - from + 1 }, (_, k) => `LO${from + k}`);
    }
  }
  const single = token.match(/^LO\s*(\d+)$/i);
  if (single) return [`LO${single[1]}`];
  return [token];
}

/**
 * The spreadsheet has one "Subtopics / Learning Objectives" column, e.g.
 *   "1D Kinematics, position, velocity (LO1, PhET Sim)"
 *   "Ch. 4; prokaryotic vs. eukaryotic structures, Gram staining (LO2); project …"
 * Codes in brackets become objectives; resource hints such as "PhET Sim" are
 * dropped (resources come from the Resource Inventory). The rest is split into
 * subtopics on ";" or line breaks, or on "," when the cell uses neither.
 */
export function splitSubtopicsAndObjectives(cell: string): {
  subtopics: string[];
  objectives: string[];
  hints: string[];
} {
  const objectives: string[] = [];
  const hints: string[] = [];
  const withoutCodes = clean(cell).replace(/\(([^()]*)\)/g, (whole, inner: string) => {
    const tokens = inner.split(",").map((t) => t.trim()).filter(Boolean);
    const looksLikeCodes = tokens.some((t) => /^LO\s*\d/i.test(t));
    if (!looksLikeCodes) return whole; // ordinary brackets: keep in the text
    for (const t of tokens) {
      if (/^LO\s*\d/i.test(t) || /^[A-Z]{2,5}\d*$/.test(t)) objectives.push(...expandObjectiveCode(t));
      else hints.push(t);
    }
    return "";
  });
  return { subtopics: splitList(withoutCodes), objectives: unique(objectives), hints };
}

/** Split a cell into items on ";" or line breaks, or on "," when it uses neither. */
export function splitList(cell: string): string[] {
  const text = clean(cell);
  if (!text) return [];
  const separator = /[;\n]/.test(text) ? /[;\n]/ : /,/;
  return text
    .split(separator)
    .map((s) => s.trim().replace(/^[-•·]\s*/, "").replace(/[.,;]+$/, "").trim())
    .filter(Boolean);
}

function unique<T>(items: T[]): T[] {
  return [...new Set(items)];
}

// ---------------------------------------------------------------------------
// Courses sheet

interface CourseInfo {
  line: number;
  code: string;
  title: string;
  departmentId: string;
  instructor: string;
  sharingMode: SharingMode;
  restricted: boolean;
  approvesVideos: boolean;
  approvesSlides: boolean;
  description: string;
  hasLabOverride?: boolean;
}

/**
 * Permission Status → sharing mode (FR-5, FR-6). An explicit "Sharing Mode"
 * column wins if the team adds one. Anything unrecognised falls back to the
 * safest mode, syllabus-only, which is also the database default.
 */
export function sharingModeFromPermission(status: string): SharingMode | null {
  const s = clean(status).toLowerCase();
  if (/restricted|agu[\s-]*only/.test(s)) return "agu-only";
  if (/partial|syllabus/.test(s)) return "syllabus-only";
  if (/^approved$|^full$/.test(s)) return "full";
  return null;
}

const COURSE_COLUMNS: ColumnSpec = {
  columns: {
    title: /^course name$|^title$/,
    code: /course code|^code$/,
    department: /department/,
    instructor: /instructor/,
    permission: /permission status/,
    approved: /approved materials/,
    sharingMode: /sharing mode/,
    description: /description/,
    hasLab: /has lab/,
  },
  required: ["title", "code", "department"],
};

function readCourses(sheet: Sheet, departments: Department[], departmentSource: string, problems: ImportProblems) {
  const table = readTable(sheet, COURSE_COLUMNS);

  const courses = new Map<string, CourseInfo>();
  for (const row of table.rows) {
    const where = `${table.name}, row ${row.line}`;
    const code = normaliseCode(row.get("code"));
    if (!/^[A-Z]{2,5} \d{3}[A-Z]?$/.test(code)) {
      problems.error(where, `"${row.get("code")}" is not a course code like PHYS 101`);
      continue;
    }
    const deptName = clean(row.get("department"));
    const dept = departments.find(
      (d) =>
        d.name.toLowerCase() === deptName.toLowerCase() ||
        d.id === slugify(deptName) ||
        d.aliases?.some((a) => a.toLowerCase() === deptName.toLowerCase()),
    );
    if (!dept) {
      problems.error(where, `department "${deptName}" is not in ${departmentSource}`);
      continue;
    }
    const permission = clean(row.get("permission"));
    const explicitMode = clean(row.get("sharingMode")).toLowerCase().replace(/[\s_]+/g, "-");
    let sharingMode: SharingMode;
    if (["full", "agu-only", "syllabus-only"].includes(explicitMode)) {
      sharingMode = explicitMode as SharingMode;
    } else {
      const derived = sharingModeFromPermission(permission);
      if (!derived) {
        problems.warn(
          where,
          `${code}: permission status "${permission || "(empty)"}" not recognised, using syllabus-only`,
        );
      }
      sharingMode = derived ?? "syllabus-only";
    }
    const approved = clean(row.get("approved")).toLowerCase();
    const hasLab = clean(row.get("hasLab")).toLowerCase();
    if (courses.has(code)) problems.warn(where, `${code} is listed twice; using this row`);
    courses.set(code, {
      line: row.line,
      code,
      title: titleCase(row.get("title")),
      departmentId: dept.id,
      instructor: clean(row.get("instructor")),
      sharingMode,
      restricted: sharingMode === "agu-only",
      approvesVideos: /video/.test(approved),
      approvesSlides: /slide/.test(approved),
      description: clean(row.get("description")),
      hasLabOverride: hasLab ? /^(yes|true|1|evet)$/.test(hasLab) : undefined,
    });
  }
  return courses;
}

// ---------------------------------------------------------------------------
// Weekly syllabus sheet

const PLACEHOLDER_COURSE = /^course\s*\d+$/i;
const NON_TEACHING = /\bbreak\b|\bexam\b|^[—–-]$|no lecture/i;
/** Week labels that are not teaching weeks; anything else non-numeric is an error. */
const EXAM_PERIOD = /^(finals?|final exams?|exams?|exam week|reading week|break)$/i;

const WEEK_COLUMNS: ColumnSpec = {
  columns: {
    course: /^course/,
    week: /^week$/,
    topic: /main topic|^topic$/,
    subtopics: /subtopic/,
    objectives: /objective/,
    format: /lecture\s*\/\s*lab|^format$/,
    available: /instructor materials/,
    links: /link|url/,
  },
  required: ["course", "week", "topic"],
};

function readWeeks(
  sheet: Sheet,
  coursesSheet: string,
  courses: Map<string, CourseInfo>,
  selected: Set<string>,
  problems: Map<string, ImportProblems>,
  general: ImportProblems,
) {
  const table = readTable(sheet, WEEK_COLUMNS);
  // The sheet has a single "Subtopics / Learning Objectives" column.
  const combined = table.sameColumn("subtopics", "objectives");

  const weeks = new Map<string, { week: Week; format: string; available: string; links: string[]; line: number }[]>();
  let placeholders = 0;

  for (const row of table.rows) {
    const where = `${table.name}, row ${row.line}`;
    const rawCourse = clean(row.get("course"));
    if (!rawCourse || PLACEHOLDER_COURSE.test(rawCourse)) {
      placeholders++;
      continue;
    }
    const code = normaliseCode(rawCourse);
    if (!selected.has(code)) {
      if (!courses.has(code)) general.warn(where, `course "${rawCourse}" is not in ${coursesSheet}, skipped`);
      continue;
    }
    const p = problems.get(code)!;
    const parsedWeek = parseWeek(row.get("week"));
    if (!parsedWeek) {
      const label = clean(row.get("week"));
      if (EXAM_PERIOD.test(label)) {
        p.warn(where, `"${label}" (${clean(row.get("topic"))}) is not a teaching week, skipped`);
      } else {
        p.error(where, `week "${label}" is not a number (expected 1–16, "14-15" or "Finals")`);
      }
      continue;
    }
    if (parsedWeek.number < 1 || parsedWeek.number > 16) {
      p.error(where, `week ${parsedWeek.number} is outside 1–16`);
      continue;
    }
    let topic = clean(row.get("topic")).replace(/\n/g, " ");
    if (!topic) {
      p.error(where, `week ${parsedWeek.number} has no main topic`);
      continue;
    }
    if (parsedWeek.span) topic = `${topic} (weeks ${parsedWeek.span})`;

    let subtopics: string[];
    let objectives: string[];
    if (combined || !table.has("objectives")) {
      const split = splitSubtopicsAndObjectives(row.get("subtopics"));
      subtopics = split.subtopics;
      objectives = split.objectives;
      if (split.hints.length) {
        p.warn(where, `week ${parsedWeek.number}: ignored resource hint(s) ${split.hints.map((h) => `"${h}"`).join(", ")} (add the resource to the Resource Inventory)`);
      }
    } else {
      subtopics = splitList(row.get("subtopics"));
      objectives = splitList(row.get("objectives"));
    }

    // A cell may hold several links separated by spaces or line breaks
    // (MBG 206 week 10). Every piece must be a full link, so a typo such as
    // "https://exa mple" is reported instead of being cut short.
    const pieces = clean(row.get("links")).split(/[\s,;]+/).filter(Boolean);
    const badPiece = pieces.find((piece) => !isValidUrl(piece));
    if (badPiece) {
      p.error(where, `week ${parsedWeek.number}: "${badPiece}" in the video links column is not a full link`);
      continue;
    }
    const links = unique(pieces);
    const list = weeks.get(code) ?? [];
    if (list.some((w) => w.week.number === parsedWeek.number)) {
      p.error(where, `week ${parsedWeek.number} appears twice`);
      continue;
    }
    list.push({
      week: { number: parsedWeek.number, topic, subtopics, objectives, materials: [] },
      format: clean(row.get("format")),
      available: clean(row.get("available")),
      links,
      line: row.line,
    });
    weeks.set(code, list);
  }
  return { weeks, placeholders };
}

// ---------------------------------------------------------------------------
// Materials

function materialId(course: string, week: number, title: string, taken: Set<string>): string {
  const base = `${slugify(course)}-w${week}-${slugify(title)}`.slice(0, 80).replace(/-+$/, "");
  let id = base;
  for (let n = 2; taken.has(id); n++) id = `${base}-${n}`;
  taken.add(id);
  return id;
}

function isValidUrl(value: string): boolean {
  try {
    const u = new URL(value);
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
}

/**
 * Materials that follow from the weekly sheet and the course permissions:
 * - links in "Instructor-Recommended Video Links" become embedded videos;
 * - if the instructor approved lecture videos but there is no link yet, the
 *   week gets a "video coming soon" placeholder;
 * - if the instructor approved slides, each lecture week gets a slides entry
 *   (AGU-only when the permission is restricted).
 * Breaks and exam weeks get nothing. Syllabus-only courses get nothing (FR-6).
 */
function generateMaterials(
  info: CourseInfo,
  entry: { week: Week; format: string; available: string; links: string[]; line: number },
  ids: Set<string>,
  p: ImportProblems,
  sheetName: string,
): Material[] {
  if (info.sharingMode === "syllabus-only") return [];
  const { week } = entry;
  const where = `${sheetName}, row ${entry.line}`;
  const materials: Material[] = [];
  const instructor = info.instructor || "the course instructor";
  const teachingWeek = !NON_TEACHING.test(entry.format) && !NON_TEACHING.test(week.topic);

  entry.links.forEach((url, i) => {
    if (!isValidUrl(url)) {
      p.error(where, `"${url}" is not a valid link`);
      return;
    }
    const title =
      entry.links.length > 1
        ? `Instructor-recommended video ${i + 1} of ${entry.links.length}`
        : "Instructor-recommended video";
    materials.push({
      id: materialId(info.code, week.number, title, ids),
      title,
      type: "video",
      section: "instructor",
      url,
      source: `YouTube, recommended by ${instructor} in the course syllabus`,
      license: "Publicly available YouTube video, embedded from its original location (not re-hosted)",
      visibility: "public",
    });
  });

  const mentionsVideo = /video/i.test(entry.available) || /video/i.test(entry.format);
  if (teachingWeek && info.approvesVideos && mentionsVideo && entry.links.length === 0) {
    const title = `Lecture video: week ${week.number}`;
    materials.push({
      id: materialId(info.code, week.number, title, ids),
      title,
      type: "video",
      section: "instructor",
      source: instructor,
      license: "Shared with the instructor's permission (Course Overview: lecture videos approved)",
      visibility: "public",
    });
  }
  if (teachingWeek && !info.approvesSlides && /slide/i.test(entry.available)) {
    p.warnForWeek(`"Instructor Materials Available" lists slides, but Course Overview does not approve slides for ${info.code}; not added`, week.number);
  }
  if (teachingWeek && info.approvesSlides && /lecture/i.test(entry.format)) {
    const title = `Lecture slides: week ${week.number}`;
    materials.push({
      id: materialId(info.code, week.number, title, ids),
      title,
      type: "slides",
      section: "instructor",
      source: instructor,
      license: info.restricted
        ? "Shared with the instructor's permission for AGU students only; not publicly available"
        : "Shared with the instructor's permission",
      visibility: info.restricted ? "agu-only" : "public",
    });
  }
  return materials;
}

const TYPE_ALIASES: [RegExp, MaterialType][] = [
  [/simulation|\bsim\b|phet/i, "simulation"],
  [/slide/i, "slides"],
  [/video|recording|playlist/i, "video"],
  [/syllabus/i, "syllabus"],
  [/lab/i, "lab-explanation"],
  [/reading|book|article|notes|pdf/i, "reading"],
  [/oer|open/i, "oer"],
];

const RESOURCE_COLUMNS: ColumnSpec = {
  columns: {
    course: /^course$/,
    week: /^week/,
    title: /resource title|^title$/,
    type: /resource type|^type$/,
    source: /^source/,
    url: /url|location|link/,
    license: /licen[cs]e|permission$/,
    placement: /placement|section/,
    status: /status/,
  },
  required: ["course", "week", "title", "url", "license"],
};

function readResources(
  sheet: Sheet,
  selected: Set<string>,
  infos: Map<string, CourseInfo>,
  courseWeeks: Map<string, Week[]>,
  ids: Map<string, Set<string>>,
  problems: Map<string, ImportProblems>,
) {
  const table = readTable(sheet, RESOURCE_COLUMNS);
  let added = 0;
  for (const row of table.rows) {
    const where = `${table.name}, row ${row.line}`;
    const code = normaliseCode(row.get("course"));
    if (!selected.has(code)) continue;
    const p = problems.get(code)!;
    const info = infos.get(code)!;
    const title = clean(row.get("title"));
    const status = clean(row.get("status")).toLowerCase();

    let visibility: Visibility;
    if (/withdrawn|hidden|removed/.test(status)) visibility = "hidden";
    else if (/agu/.test(status)) visibility = "agu-only";
    else if (/published|public|approved|ready/.test(status)) visibility = "public";
    else {
      p.warn(where, `"${title}" has status "${status || "(empty)"}", not imported until it is Published`);
      continue;
    }
    if (info.sharingMode === "syllabus-only") {
      p.warn(where, `"${title}" skipped: ${code} is syllabus-only`);
      continue;
    }
    const weekNumber = parseWeek(row.get("week"))?.number;
    const week = courseWeeks.get(code)?.find((w) => w.number === weekNumber);
    if (!week) {
      p.error(where, `"${title}": week "${clean(row.get("week"))}" does not exist in the weekly syllabus`);
      continue;
    }
    const url = clean(row.get("url"));
    if (url && !isValidUrl(url)) {
      p.error(where, `"${title}": "${url}" is not a valid link`);
      continue;
    }
    const license = clean(row.get("license"));
    const source = clean(row.get("source"));
    if (!title || !license || !source) {
      // NFR-4: nothing is published without a source and a licence/permission record.
      p.error(where, `resource needs a title, a source and a licence/permission note`);
      continue;
    }
    const rawType = clean(row.get("type"));
    const type = TYPE_ALIASES.find(([re]) => re.test(rawType))?.[1];
    if (!type) {
      p.error(where, `"${title}": unknown resource type "${rawType}"`);
      continue;
    }
    const placement = clean(row.get("placement")).toLowerCase();
    const section: MaterialSection = /lab/.test(placement)
      ? "lab"
      : /instructor/.test(placement)
        ? "instructor"
        : "oer";
    week.materials.push({
      id: materialId(code, week.number, title, ids.get(code)!),
      title,
      type,
      section,
      ...(url ? { url } : {}),
      source,
      license,
      visibility,
    });
    added++;
  }
  return added;
}

// ---------------------------------------------------------------------------
// Finding the sheets and running the import

/**
 * Picks the Course Overview, Weekly Syllabus and Resource Inventory sheets
 * from a workbook or a set of CSV files by their header rows, so sheet and
 * file names do not matter.
 */
export function findSheets(sheets: Sheet[]): { courses?: Sheet; weekly?: Sheet; resources?: Sheet } {
  const left = [...sheets];
  const take = (spec: ColumnSpec) => {
    const i = left.findIndex((s) => findTable(s, spec));
    return i >= 0 ? left.splice(i, 1)[0] : undefined;
  };
  // Resources first: its "Course" + "Week" header would also pass as a weekly sheet.
  const resources = take(RESOURCE_COLUMNS);
  const courses = take(COURSE_COLUMNS);
  const weekly = take(WEEK_COLUMNS);
  return { courses, weekly, resources };
}

export interface CourseResult {
  code: string;
  /** Always filled in; only use it when problems.errors is empty. */
  course: Course;
  problems: ImportProblems;
}

export interface ImportResult {
  /** Problems that do not belong to one course. */
  general: ImportProblems;
  courses: CourseResult[];
  /** Empty "Course 4", "Course 5"… template rows that were skipped. */
  placeholders: number;
  /** Resources added from the Resource Inventory; null without that sheet. */
  resourcesAdded: number | null;
}

export function importSyllabus(input: {
  courses: Sheet;
  weekly: Sheet;
  resources?: Sheet;
  departments: Department[];
  /** Where the departments come from, for messages ("data/departments.json"). */
  departmentSource: string;
  /** Only these course codes; all when empty. */
  only?: string[];
}): ImportResult {
  const general = new ImportProblems();
  const infos = readCourses(input.courses, input.departments, input.departmentSource, general);
  const only = (input.only ?? []).map(normaliseCode);
  for (const code of only) {
    if (!infos.has(code)) general.error("arguments", `${code} is not in ${input.courses.name}`);
  }
  const selected = new Set(only.length ? only : infos.keys());
  const problems = new Map([...selected].map((code) => [code, new ImportProblems()]));

  const { weeks: weekRows, placeholders } = readWeeks(input.weekly, input.courses.name, infos, selected, problems, general);

  const ids = new Map([...selected].map((code) => [code, new Set<string>()]));
  const courseWeeks = new Map<string, Week[]>();
  for (const code of selected) {
    const info = infos.get(code);
    if (!info) continue;
    const entries = (weekRows.get(code) ?? []).sort((a, b) => a.week.number - b.week.number);
    if (entries.length === 0) {
      problems.get(code)!.warn(input.weekly.name, `no weekly rows for ${code}; creating the course with an empty weeks list`);
    }
    for (const entry of entries) {
      entry.week.materials = generateMaterials(info, entry, ids.get(code)!, problems.get(code)!, input.weekly.name);
    }
    courseWeeks.set(code, entries.map((e) => e.week));
  }

  const resourcesAdded = input.resources
    ? readResources(input.resources, selected, infos, courseWeeks, ids, problems)
    : null;

  const courses: CourseResult[] = [];
  for (const code of selected) {
    const info = infos.get(code);
    if (!info) continue;
    const p = problems.get(code)!;
    p.flushGroups();
    const course: Course = {
      code,
      slug: slugify(code),
      title: info.title,
      departmentId: info.departmentId,
      instructor: info.instructor,
      description: info.description,
      sharingMode: info.sharingMode,
      hasLab: info.hasLabOverride ?? weekRows.get(code)?.some((e) => /\blab\b/i.test(e.format)) ?? false,
      weeks: courseWeeks.get(code) ?? [],
    };
    const result = CourseSchema.safeParse(course);
    if (!result.success) {
      for (const issue of formatIssues(result.error)) p.error(`${code} (schema)`, issue);
    }
    courses.push({ code, course: result.success ? result.data : course, problems: p });
  }
  return { general, courses, placeholders, resourcesAdded };
}
