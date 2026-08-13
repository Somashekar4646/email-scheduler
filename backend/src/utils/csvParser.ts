import { parse } from "csv-parse/sync";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Accepts either a CSV (with or without an "email" header column) or a
 * plain-text file with one address per line, and returns the deduped, valid
 * email addresses found in it.
 */
export function extractEmails(fileBuffer: Buffer): string[] {
  const text = fileBuffer.toString("utf-8").trim();
  if (!text) return [];

  const found = new Set<string>();

  // Try CSV parsing first (handles multi-column files, e.g. name,email).
  try {
    const rows: string[][] = parse(text, {
      skip_empty_lines: true,
      relax_column_count: true,
    });
    for (const row of rows) {
      for (const cell of row) {
        const candidate = cell.trim();
        if (EMAIL_RE.test(candidate)) found.add(candidate.toLowerCase());
      }
    }
  } catch {
    // fall through to line-based parsing below
  }

  if (found.size === 0) {
    for (const line of text.split(/\r?\n/)) {
      const candidate = line.trim();
      if (EMAIL_RE.test(candidate)) found.add(candidate.toLowerCase());
    }
  }

  return Array.from(found);
}
