// Log classifications only, never raw exception messages, user input, SQL or secrets.
export function safeScrapeError(error: unknown): string {
  const codes = new Set<string>();
  const constraints = new Set<string>();
  const kinds = new Set<string>();
  const seen = new Set<object>();
  const knownConstraints = ["scrape_reservation", "scrape_run_intent", "quota_nonnegative"];
  const knownKinds = ["Error", "TypeError", "PrismaClientKnownRequestError", "PrismaClientUnknownRequestError", "PrismaClientInitializationError", "PrismaClientValidationError", "DriverAdapterError", "ConstraintViolation", "TableDoesNotExist", "ColumnNotFound", "UniqueConstraintViolation", "ConnectionError", "TransactionWriteConflict"];
  const visit = (value: unknown, depth: number): void => {
    if (!value || typeof value !== "object" || depth > 5 || seen.has(value)) return;
    seen.add(value);
    const v = value as Record<string, unknown>;
    for (const key of ["name", "kind"]) {
      const item = v[key];
      if (typeof item === "string" && knownKinds.includes(item)) kinds.add(item);
    }
    for (const key of ["code", "originalCode", "sqlState", "sqlstate"]) {
      const item = v[key];
      if (typeof item === "string" && /^(?:P\d{4}|[0-9]{2}[0-9A-Z]{3})$/.test(item)) codes.add(item);
    }
    for (const key of ["message", "constraint", "database_error", "originalMessage", "detail"]) {
      const item = v[key];
      if (typeof item === "string") for (const c of knownConstraints) if (item.includes(c)) constraints.add(c);
    }
    for (const key of ["cause", "meta", "driverAdapterError", "originalError", "database_error", "constraint"]) visit(v[key], depth + 1);
  };
  try { visit(error, 0); } catch { /* Logging must not replace the original failure. */ }
  return JSON.stringify({ kinds: [...kinds], codes: [...codes], constraints: [...constraints] });
}
