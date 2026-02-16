// =============================================================================
// Logger — structured logging with request correlation
//
// Thin wrapper around console for now. Replace internals with pino/winston
// if you need file output, structured JSON in production, or log levels.
//
// NEVER log: raw PDFs, auth tokens, secrets, or PII beyond email addresses.
// =============================================================================

function formatMessage(level: string, message: string, data?: Record<string, unknown>): string {
  const ts = new Date().toISOString();
  const base = `[${ts}] ${level}: ${message}`;
  if (data && Object.keys(data).length > 0) {
    return `${base} ${JSON.stringify(data)}`;
  }
  return base;
}

export const logger = {
  info(message: string, data?: Record<string, unknown>): void {
    console.log(formatMessage("INFO", message, data));
  },

  warn(message: string, data?: Record<string, unknown>): void {
    console.warn(formatMessage("WARN", message, data));
  },

  error(message: string, error?: unknown, data?: Record<string, unknown>): void {
    const errData = error instanceof Error
      ? { errorName: error.name, errorMessage: error.message }
      : error
        ? { errorRaw: String(error) }
        : {};
    console.error(formatMessage("ERROR", message, { ...errData, ...data }));
  },
};
