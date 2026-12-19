import { and, asc, eq, inArray, max } from "drizzle-orm";
import { Hono } from "hono";
import { z } from "zod";
import { db } from "../db/index.js";
import { categories } from "../db/schema.js";
import { cleanText, isInvalidId, isUniqueViolation, parseBody } from "../lib/http.js";
import { type AuthEnv, requireSession } from "../middleware/require-session.js";

const nameSchema = z
  .string()
  .transform(cleanText)
  .pipe(z.string().min(1, "Category name is required").max(60, "Category name is too long"));

const createSchema = z.object({ name: nameSchema });
const updateSchema = z.object({ name: nameSchema });
const reorderSchema = z.object({ ids: z.array(z.uuid()).min(1).max(500) });

const columns = {
  id: categories.id,
  name: categories.name,
  sortOrder: categories.sortOrder,
};

const duplicate = { error: "You already have a category with that name." };

export const categoryRoutes = new Hono<AuthEnv>()
  .use(requireSession)

  .get("/", async (c) => {
    const rows = await db
      .select(columns)
      .from(categories)
      .where(eq(categories.userId, c.var.user.id))
      .orderBy(asc(categories.sortOrder), asc(categories.name));
    return c.json(rows);
  })

  .post("/", async (c) => {
    const body = await parseBody(c, createSchema);
    if ("response" in body) return body.response;
    const userId = c.var.user.id;

    // New categories go to the end of the list.
    const [last] = await db
      .select({ value: max(categories.sortOrder) })
      .from(categories)
      .where(eq(categories.userId, userId));

    try {
      const [row] = await db
        .insert(categories)
        .values({ userId, name: body.data.name, sortOrder: (last?.value ?? -1) + 1 })
        .returning(columns);
      return c.json(row, 201);
    } catch (error) {
      if (isUniqueViolation(error)) return c.json(duplicate, 409);
      throw error;
    }
  })

  // Saves a new display order: ids in the order they should appear.
  .put("/order", async (c) => {
    const body = await parseBody(c, reorderSchema);
    if ("response" in body) return body.response;
    const userId = c.var.user.id;
    const { ids } = body.data;

    const owned = await db
      .select({ id: categories.id })
      .from(categories)
      .where(and(eq(categories.userId, userId), inArray(categories.id, ids)));
    if (owned.length !== new Set(ids).size) {
      return c.json({ error: "Unknown category in the list." }, 400);
    }

    const [first, ...rest] = ids.map((id, index) =>
      db
        .update(categories)
        .set({ sortOrder: index })
        .where(and(eq(categories.id, id), eq(categories.userId, userId))),
    );
    // One round trip, applied all-or-nothing.
    await db.batch([first!, ...rest]);
    return c.json({ ok: true });
  })

  .patch("/:id", async (c) => {
    const id = c.req.param("id");
    if (isInvalidId(id)) return c.json({ error: "Category not found" }, 404);
    const body = await parseBody(c, updateSchema);
    if ("response" in body) return body.response;

    try {
      const [row] = await db
        .update(categories)
        .set({ name: body.data.name })
        .where(and(eq(categories.id, id), eq(categories.userId, c.var.user.id)))
        .returning(columns);
      if (!row) return c.json({ error: "Category not found" }, 404);
      return c.json(row);
    } catch (error) {
      if (isUniqueViolation(error)) return c.json(duplicate, 409);
      throw error;
    }
  })

  // Items in a deleted category become "Uncategorized" (ON DELETE SET NULL).
  .delete("/:id", async (c) => {
    const id = c.req.param("id");
    if (isInvalidId(id)) return c.json({ error: "Category not found" }, 404);
    const [row] = await db
      .delete(categories)
      .where(and(eq(categories.id, id), eq(categories.userId, c.var.user.id)))
      .returning({ id: categories.id });
    if (!row) return c.json({ error: "Category not found" }, 404);
    return c.json({ ok: true });
  });
