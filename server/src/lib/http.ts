import type { Context } from "hono";
import { z } from "zod";

/** Parses a JSON body with a Zod schema, or returns a 400 response. */
export async function parseBody<T extends z.ZodType>(
  c: Context,
  schema: T,
): Promise<{ data: z.infer<T> } | { response: Response }> {
  const json = await c.req.json().catch(() => undefined);
  const result = schema.safeParse(json);
  if (!result.success) {
    const message = result.error.issues[0]?.message ?? "Invalid request";
    return { response: c.json({ error: message }, 400) };
  }
  return { data: result.data };
}

/** True for an invalid :id param, so the route can answer 404 instead of a database error. */
export function isInvalidId(id: string) {
  return !z.uuid().safeParse(id).success;
}

/** True when Postgres rejected a row because of a unique constraint. */
export function isUniqueViolation(error: unknown): boolean {
  let current: unknown = error;
  // Drizzle wraps the driver error; the Postgres code may sit on a nested cause.
  for (let depth = 0; current && depth < 5; depth++) {
    if (typeof current === "object" && "code" in current && current.code === "23505") return true;
    current = typeof current === "object" && "cause" in current ? current.cause : undefined;
  }
  return false;
}

/** Trims and collapses inner whitespace: "  Red   Horse " → "Red Horse". */
export const cleanText = (value: string) => value.trim().replace(/\s+/g, " ");
