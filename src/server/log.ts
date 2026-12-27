import "server-only";

/**
 * Logs what failed without personal data. Error messages are left out on purpose, because mail and
 * database errors can contain addresses, phone numbers or tokens.
 */
export function logError(event: string, error: unknown) {
  const e = error as { name?: string; code?: string | number; body?: { code?: string } } | undefined;
  console.error(
    JSON.stringify({ level: "error", time: new Date().toISOString(), event, name: e?.name, code: e?.code ?? e?.body?.code }),
  );
}
