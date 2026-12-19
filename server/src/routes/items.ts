import { and, asc, eq } from "drizzle-orm";
import { Hono } from "hono";
import { z } from "zod";
import { db } from "../db/index.js";
import { categories, items } from "../db/schema.js";
import { cleanText, isInvalidId, isUniqueViolation, parseBody } from "../lib/http.js";
import { type AuthEnv, requireSession } from "../middleware/require-session.js";

const fields = {
  name: z
    .string()
    .transform(cleanText)
    .pipe(z.string().min(1, "Item name is required").max(100, "Item name is too long")),
  // Empty or missing variant means "no variant".
  variant: z
    .string()
    .nullish()
    .transform((value) => (value ? cleanText(value) || null : null))
    .pipe(z.string().max(60, "Variant is too long").nullable()),
  price: z
    .number({ error: "Price must be a number" })
    .min(0, "Price can't be negative")
    .max(999_999.99, "Price is too high")
    .refine((value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-6, {
      message: "Price can have at most 2 decimal places",
    }),
  categoryId: z.uuid().nullable(),
  isAvailable: z.boolean(),
};

const createSchema = z.object({
  ...fields,
  categoryId: fields.categoryId.default(null),
  isAvailable: fields.isAvailable.default(true),
});
const updateSchema = z.object(fields).partial();

const columns = {
  id: items.id,
  name: items.name,
  variant: items.variant,
  price: items.price,
  categoryId: items.categoryId,
  isAvailable: items.isAvailable,
  updatedAt: items.updatedAt,
};

type ItemRow = { price: string } & Record<string, unknown>;
// Postgres numeric comes back as a string ("120.00"); the app gets a number.
const toItem = (row: ItemRow) => ({ ...row, price: Number(row.price) });

const duplicate = { error: "This item and variant already exist." };

/** A category id from the request must belong to the same store. */
async function categoryBelongsToStore(categoryId: string | null | undefined, userId: string) {
  if (!categoryId) return true;
  const [row] = await db
    .select({ id: categories.id })
    .from(categories)
    .where(and(eq(categories.id, categoryId), eq(categories.userId, userId)));
  return !!row;
}

export const itemRoutes = new Hono<AuthEnv>()
  .use(requireSession)

  .get("/", async (c) => {
    const rows = await db
      .select(columns)
      .from(items)
      .where(eq(items.userId, c.var.user.id))
      .orderBy(asc(items.name), asc(items.variant));
    return c.json(rows.map(toItem));
  })

  .post("/", async (c) => {
    const body = await parseBody(c, createSchema);
    if ("response" in body) return body.response;
    const userId = c.var.user.id;
    const { price, ...rest } = body.data;

    if (!(await categoryBelongsToStore(rest.categoryId, userId))) {
      return c.json({ error: "Category not found" }, 400);
    }
    try {
      const [row] = await db
        .insert(items)
        .values({ ...rest, userId, price: price.toFixed(2) })
        .returning(columns);
      return c.json(toItem(row!), 201);
    } catch (error) {
      if (isUniqueViolation(error)) return c.json(duplicate, 409);
      throw error;
    }
  })

  .patch("/:id", async (c) => {
    const id = c.req.param("id");
    if (isInvalidId(id)) return c.json({ error: "Item not found" }, 404);
    const body = await parseBody(c, updateSchema);
    if ("response" in body) return body.response;
    const userId = c.var.user.id;
    const { price, ...rest } = body.data;

    if (!(await categoryBelongsToStore(rest.categoryId, userId))) {
      return c.json({ error: "Category not found" }, 400);
    }
    const changes = { ...rest, ...(price === undefined ? {} : { price: price.toFixed(2) }) };
    if (Object.keys(changes).length === 0) return c.json({ error: "Nothing to update" }, 400);

    try {
      const [row] = await db
        .update(items)
        .set(changes)
        .where(and(eq(items.id, id), eq(items.userId, userId)))
        .returning(columns);
      if (!row) return c.json({ error: "Item not found" }, 404);
      return c.json(toItem(row));
    } catch (error) {
      if (isUniqueViolation(error)) return c.json(duplicate, 409);
      throw error;
    }
  })

  .delete("/:id", async (c) => {
    const id = c.req.param("id");
    if (isInvalidId(id)) return c.json({ error: "Item not found" }, 404);
    const [row] = await db
      .delete(items)
      .where(and(eq(items.id, id), eq(items.userId, c.var.user.id)))
      .returning({ id: items.id });
    if (!row) return c.json({ error: "Item not found" }, 404);
    return c.json({ ok: true });
  });
