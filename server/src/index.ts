import { sql } from "drizzle-orm";
import { Hono } from "hono";
import { auth } from "./auth.js";
import { db } from "./db/index.js";
import { requireSession } from "./middleware/require-session.js";
import { askRoutes } from "./routes/ask.js";
import { categoryRoutes } from "./routes/categories.js";
import { debtorRoutes } from "./routes/debtors.js";
import { itemRoutes } from "./routes/items.js";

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

app.route("/api/categories", categoryRoutes);
app.route("/api/items", itemRoutes);
app.route("/api/ask", askRoutes);
app.route("/api/debtors", debtorRoutes);

app.notFound((c) => c.json({ error: "Not found" }, 404));

app.onError((error, c) => {
  console.error(error);
  return c.json({ error: "Something went wrong on the server." }, 500);
});

export default app;
