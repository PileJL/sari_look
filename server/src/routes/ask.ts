import { asc, eq } from "drizzle-orm";
import { Hono } from "hono";
import { db } from "../db/index.js";
import { items } from "../db/schema.js";
import { LookupBusyError, LookupUnavailableError, lookUpPrices } from "../lib/voice-lookup.js";
import { type AuthEnv, requireSession } from "../middleware/require-session.js";

// Vercel caps request bodies at 4.5 MB. A 15-second clip is far smaller than this.
const MAX_AUDIO_BYTES = 3 * 1024 * 1024;

// Audio types Gemini accepts, by file extension. The extension wins over the upload's
// own type, which phones fill in loosely (e.g. "audio/x-aac" or "application/octet-stream").
const typesByExtension: Record<string, string> = {
  aac: "audio/aac",
  m4a: "audio/mp4",
  mp4: "audio/mp4",
  wav: "audio/wav",
  mp3: "audio/mp3",
  ogg: "audio/ogg",
  flac: "audio/flac",
  "3gp": "audio/3gpp",
};

function audioType(file: File) {
  const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
  return typesByExtension[extension] ?? (file.type.startsWith("audio/") ? file.type : undefined);
}

export const askRoutes = new Hono<AuthEnv>()
  .use(requireSession)

  // Multipart form with one "audio" file: the recorded question.
  .post("/", async (c) => {
    const form = await c.req.parseBody().catch(() => undefined);
    const audio = form?.["audio"];
    if (!(audio instanceof File) || audio.size === 0) {
      return c.json({ error: "No recording was sent." }, 400);
    }
    if (audio.size > MAX_AUDIO_BYTES) {
      return c.json({ error: "The recording is too long. Keep it short." }, 413);
    }
    const mimeType = audioType(audio);
    if (!mimeType) return c.json({ error: "Unsupported recording format." }, 415);

    const rows = await db
      .select({
        id: items.id,
        name: items.name,
        variant: items.variant,
        price: items.price,
        isAvailable: items.isAvailable,
      })
      .from(items)
      .where(eq(items.userId, c.var.user.id))
      .orderBy(asc(items.name), asc(items.variant));
    if (rows.length === 0) {
      return c.json({ error: "This store has no items yet. Add some first." }, 400);
    }
    const storeItems = rows.map((row) => ({ ...row, price: Number(row.price) }));

    try {
      const result = await lookUpPrices(
        { data: new Uint8Array(await audio.arrayBuffer()), mimeType },
        storeItems,
      );
      return c.json(result);
    } catch (error) {
      if (error instanceof LookupUnavailableError) {
        return c.json({ error: "The AI is busy right now. Try again in a few seconds." }, 503);
      }
      if (error instanceof LookupBusyError) {
        return c.json({ error: "Too many questions right now. Wait a minute and try again." }, 429);
      }
      console.error(error);
      return c.json({ error: "Couldn't understand the recording. Try again." }, 502);
    }
  });
