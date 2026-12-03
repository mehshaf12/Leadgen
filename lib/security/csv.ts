/** Escape a CSV cell for spreadsheet viewing, including OWASP formula injection. */
export function spreadsheetSafeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  let text = value instanceof Date ? value.toISOString() : String(value);
  // Escape dangerous spreadsheet formula starters, including whitespace-prefixed forms.
  if (/^[\s\uFEFF]*[=+\-@]/u.test(text)) text = `'${text}`;
  if (/[",\r\n]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}
