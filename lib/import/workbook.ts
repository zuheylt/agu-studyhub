import readExcelFile from "read-excel-file/universal-single-thread";
import { decodeCsvBytes, detectDelimiter, parseCsv, type Sheet } from "./syllabus";

/** Largest upload accepted (the team workbook is about 25 KB). */
export const MAX_IMPORT_BYTES = 900 * 1024;

type Cell = string | number | boolean | Date | null | undefined;

/** Excel cells are typed (week 3 is the number 3); the importer reads text. */
function cellText(value: Cell): string {
  if (value === null || value === undefined) return "";
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (typeof value === "boolean") return value ? "TRUE" : "FALSE";
  return String(value);
}

/**
 * Reads uploaded files into sheets: every sheet of an .xlsx workbook, or one
 * sheet per .csv file. Throws an Error with a readable message.
 */
export async function readUploadedSheets(files: { name: string; bytes: Uint8Array }[]): Promise<Sheet[]> {
  const sheets: Sheet[] = [];
  for (const file of files) {
    const lower = file.name.toLowerCase();
    if (lower.endsWith(".xlsx")) {
      let workbook: { sheet: string; data: Cell[][] }[];
      try {
        workbook = await readExcelFile(file.bytes);
      } catch {
        throw new Error(`${file.name} could not be read as an Excel workbook. Save it as .xlsx and try again.`);
      }
      for (const { sheet, data } of workbook) {
        sheets.push({ name: `${sheet} sheet`, rows: data.map((row) => row.map(cellText)) });
      }
    } else if (lower.endsWith(".csv")) {
      const { text } = decodeCsvBytes(file.bytes);
      sheets.push({ name: file.name, rows: parseCsv(text, detectDelimiter(text)) });
    } else {
      throw new Error(`${file.name}: only .xlsx and .csv files can be imported.`);
    }
  }
  return sheets;
}
