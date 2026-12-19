import { sql } from "drizzle-orm";
import { Hono } from "hono";
import { auth } from "./auth.js";
import { db } from "./db/index.js";
import { requireSession } from "./middleware/require-session.js";

const app = new Hono();

app.get("/", (c) => c.json({ name: "SariLook API", ok: true }));

// Called when the app opens so the function and the database are awake
// by the time someone uses the app.
app.get("/api/ping", async (c) => {
  await db.execute(sql`select 1`);
  return c.json({ ok: true });
});

// Better Auth: sign up, sign in, sign out, session.
app.on(["GET", "POST"], "/api/auth/*", (c) => auth.handler(c.req.raw));

// The logged-in store.
app.get("/api/me", requireSession, (c) => {
  const { id, name, email } = c.var.user;
  return c.json({ id, name, email });
});

export default app;
