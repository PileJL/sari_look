import { and, asc, desc, eq, sql } from "drizzle-orm";
import { Hono } from "hono";
import { z } from "zod";
import { db } from "../db/index.js";
import { debtEntries, debtors, debtPayments } from "../db/schema.js";
import { cleanText, isInvalidId, isUniqueViolation, parseBody } from "../lib/http.js";
import { type AuthEnv, requireSession } from "../middleware/require-session.js";

const twoDecimals = (value: number) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-6;
const toCents = (value: number | string) => Math.round(Number(value) * 100);
const fromCents = (cents: number) => (cents / 100).toFixed(2);

const nameSchema = z
  .string({ error: "Enter the person's name" })
  .transform(cleanText)
  .pipe(z.string().min(1, "Enter the person's name").max(60, "Name is too long"));

const entrySchema = z.object({
  itemName: z
    .string()
    .transform(cleanText)
    .pipe(z.string().min(1, "Item name is required").max(100, "Item name is too long")),
  variant: z
    .string()
    .nullish()
    .transform((value) => (value ? cleanText(value) || null : null))
    .pipe(z.string().max(60, "Variant is too long").nullable()),
  unitPrice: z
    .number({ error: "Price must be a number" })
    .min(0, "Price can't be negative")
    .max(999_999.99, "Price is too high")
    .refine(twoDecimals, { message: "Price can have at most 2 decimal places" }),
  qty: z
    .number({ error: "Quantity must be a number" })
    .int("Quantity must be a whole number")
    .min(1, "Quantity must be at least 1")
    .max(999, "Quantity is too high"),
});
const entriesSchema = z.array(entrySchema).min(1, "Add at least one item").max(100, "Too many items at once");

const createSchema = z.object({ name: nameSchema, entries: entriesSchema });
const renameSchema = z.object({ name: nameSchema });
const addEntriesSchema = z.object({ entries: entriesSchema });
const paymentSchema = z.object({
  amount: z
    .number({ error: "Amount must be a number" })
    .positive("Enter an amount above zero")
    .max(9_999_999.99, "Amount is too high")
    .refine(twoDecimals, { message: "Amount can have at most 2 decimal places" }),
});

const duplicate = { error: "Someone with this name is already on the list." };
const notFound = { error: "Person not found" };

// Totals per person, as subqueries on the debtors row. Written with explicit table names:
// Drizzle leaves them out of selected columns, which would make "id" point at the wrong table.
const owedSql = sql<string>`coalesce((select sum(e.total_price) from debt_entries e where e.debtor_id = "debtors"."id"), 0)`;
const paidSql = sql<string>`coalesce((select sum(p.amount) from debt_payments p where p.debtor_id = "debtors"."id"), 0)`;
const lastActivitySql = sql<string | null>`greatest(
  (select max(e.taken_at) from debt_entries e where e.debtor_id = "debtors"."id"),
  (select max(p.paid_at) from debt_payments p where p.debtor_id = "debtors"."id")
)`;

const summaryColumns = {
  id: debtors.id,
  name: debtors.name,
  owed: owedSql,
  paid: paidSql,
  lastActivityAt: lastActivitySql,
};

type SummaryRow = { id: string; name: string; owed: string; paid: string; lastActivityAt: string | Date | null };
// Postgres numeric comes back as a string; the app gets numbers.
const toSummary = (row: SummaryRow) => {
  const owed = toCents(row.owed);
  const paid = toCents(row.paid);
  return {
    id: row.id,
    name: row.name,
    totalOwed: owed / 100,
    totalPaid: paid / 100,
    balance: (owed - paid) / 100,
    lastActivityAt: row.lastActivityAt ? new Date(row.lastActivityAt).toISOString() : null,
  };
};

const entryColumns = {
  id: debtEntries.id,
  itemName: debtEntries.itemName,
  variant: debtEntries.variant,
  unitPrice: debtEntries.unitPrice,
  qty: debtEntries.qty,
  totalPrice: debtEntries.totalPrice,
  takenAt: debtEntries.takenAt,
};
const paymentColumns = { id: debtPayments.id, amount: debtPayments.amount, paidAt: debtPayments.paidAt };

const toEntry = (row: { unitPrice: string; totalPrice: string } & Record<string, unknown>) => ({
  ...row,
  unitPrice: Number(row.unitPrice),
  totalPrice: Number(row.totalPrice),
});
const toPayment = (row: { amount: string } & Record<string, unknown>) => ({ ...row, amount: Number(row.amount) });

/** The store's person with this id, or undefined. */
async function findDebtor(id: string, userId: string) {
  const [row] = await db
    .select({ id: debtors.id })
    .from(debtors)
    .where(and(eq(debtors.id, id), eq(debtors.userId, userId)));
  return row;
}

/** Saves the items taken, with the total worked out here in centavos so it is exact. */
async function insertEntries(userId: string, debtorId: string, entries: z.infer<typeof entriesSchema>) {
  await db.insert(debtEntries).values(
    entries.map((entry) => ({
      userId,
      debtorId,
      itemName: entry.itemName,
      variant: entry.variant,
      unitPrice: entry.unitPrice.toFixed(2),
      qty: entry.qty,
      totalPrice: fromCents(toCents(entry.unitPrice) * entry.qty),
    })),
  );
}

export const debtorRoutes = new Hono<AuthEnv>()
  .use(requireSession)

  // Everyone on the list with their balance.
  .get("/", async (c) => {
    const rows = await db
      .select(summaryColumns)
      .from(debtors)
      .where(eq(debtors.userId, c.var.user.id))
      .orderBy(asc(debtors.name));
    return c.json(rows.map(toSummary));
  })

  // Adds items on credit for a person by name. Someone new is added to the list first.
  .post("/", async (c) => {
    const body = await parseBody(c, createSchema);
    if ("response" in body) return body.response;
    const userId = c.var.user.id;
    const { name, entries } = body.data;

    const [created] = await db.insert(debtors).values({ userId, name }).onConflictDoNothing().returning({ id: debtors.id });
    let debtorId = created?.id;
    if (!debtorId) {
      // Already on the list, maybe typed with different capitals.
      const [existing] = await db
        .select({ id: debtors.id })
        .from(debtors)
        .where(and(eq(debtors.userId, userId), sql`lower(${debtors.name}) = lower(${name})`));
      debtorId = existing?.id;
    }
    if (!debtorId) return c.json({ error: "Couldn't save this person. Please try again." }, 409);

    await insertEntries(userId, debtorId, entries);
    return c.json({ id: debtorId, created: !!created }, 201);
  })

  // One person with their full history.
  .get("/:id", async (c) => {
    const id = c.req.param("id");
    if (isInvalidId(id)) return c.json(notFound, 404);
    const userId = c.var.user.id;

    const [summaries, entries, payments] = await db.batch([
      db
        .select(summaryColumns)
        .from(debtors)
        .where(and(eq(debtors.id, id), eq(debtors.userId, userId))),
      db
        .select(entryColumns)
        .from(debtEntries)
        .where(and(eq(debtEntries.debtorId, id), eq(debtEntries.userId, userId)))
        .orderBy(desc(debtEntries.takenAt)),
      db
        .select(paymentColumns)
        .from(debtPayments)
        .where(and(eq(debtPayments.debtorId, id), eq(debtPayments.userId, userId)))
        .orderBy(desc(debtPayments.paidAt)),
    ]);
    const summary = summaries[0];
    if (!summary) return c.json(notFound, 404);
    return c.json({ ...toSummary(summary), entries: entries.map(toEntry), payments: payments.map(toPayment) });
  })

  .patch("/:id", async (c) => {
    const id = c.req.param("id");
    if (isInvalidId(id)) return c.json(notFound, 404);
    const body = await parseBody(c, renameSchema);
    if ("response" in body) return body.response;
    try {
      const [row] = await db
        .update(debtors)
        .set({ name: body.data.name })
        .where(and(eq(debtors.id, id), eq(debtors.userId, c.var.user.id)))
        .returning({ id: debtors.id, name: debtors.name });
      if (!row) return c.json(notFound, 404);
      return c.json(row);
    } catch (error) {
      if (isUniqueViolation(error)) return c.json(duplicate, 409);
      throw error;
    }
  })

  // Removes the person with all their entries and payments.
  .delete("/:id", async (c) => {
    const id = c.req.param("id");
    if (isInvalidId(id)) return c.json(notFound, 404);
    const [row] = await db
      .delete(debtors)
      .where(and(eq(debtors.id, id), eq(debtors.userId, c.var.user.id)))
      .returning({ id: debtors.id });
    if (!row) return c.json(notFound, 404);
    return c.json({ ok: true });
  })

  .post("/:id/entries", async (c) => {
    const id = c.req.param("id");
    if (isInvalidId(id)) return c.json(notFound, 404);
    const body = await parseBody(c, addEntriesSchema);
    if ("response" in body) return body.response;
    const userId = c.var.user.id;
    if (!(await findDebtor(id, userId))) return c.json(notFound, 404);
    await insertEntries(userId, id, body.data.entries);
    return c.json({ id }, 201);
  })

  // Removing an item is refused when it would leave the person paid more than they took.
  .delete("/:id/entries/:entryId", async (c) => {
    const { id, entryId } = c.req.param();
    if (isInvalidId(id) || isInvalidId(entryId)) return c.json({ error: "Entry not found" }, 404);
    const userId = c.var.user.id;
    const [row] = await db
      .delete(debtEntries)
      .where(
        and(
          eq(debtEntries.id, entryId),
          eq(debtEntries.debtorId, id),
          eq(debtEntries.userId, userId),
          sql`(select coalesce(sum(e.total_price), 0) from debt_entries e where e.debtor_id = ${id}) - ${debtEntries.totalPrice}
            >= (select coalesce(sum(p.amount), 0) from debt_payments p where p.debtor_id = ${id})`,
        ),
      )
      .returning({ id: debtEntries.id });
    if (row) return c.json({ ok: true });

    const [exists] = await db
      .select({ id: debtEntries.id })
      .from(debtEntries)
      .where(and(eq(debtEntries.id, entryId), eq(debtEntries.debtorId, id), eq(debtEntries.userId, userId)));
    if (!exists) return c.json({ error: "Entry not found" }, 404);
    return c.json({ error: "This item is already paid for. Remove a payment first." }, 409);
  })

  // A payment is saved only if it isn't more than what's still owed. The check and the insert
  // are one statement, so two phones paying at the same moment can't both slip past it.
  .post("/:id/payments", async (c) => {
    const id = c.req.param("id");
    if (isInvalidId(id)) return c.json(notFound, 404);
    const body = await parseBody(c, paymentSchema);
    if ("response" in body) return body.response;
    const userId = c.var.user.id;
    const amount = body.data.amount.toFixed(2);

    const result = await db.execute<{ id: string }>(sql`
      insert into debt_payments (user_id, debtor_id, amount)
      select ${userId}, d.id, ${amount}::numeric
      from debtors d
      where d.id = ${id} and d.user_id = ${userId}
        and (select coalesce(sum(e.total_price), 0) from debt_entries e where e.debtor_id = d.id)
          - (select coalesce(sum(p.amount), 0) from debt_payments p where p.debtor_id = d.id)
          >= ${amount}::numeric
      returning id
    `);
    if (result.rows[0]) return c.json({ id: result.rows[0].id }, 201);

    if (!(await findDebtor(id, userId))) return c.json(notFound, 404);
    return c.json({ error: "That's more than what's owed." }, 409);
  })

  .delete("/:id/payments/:paymentId", async (c) => {
    const { id, paymentId } = c.req.param();
    if (isInvalidId(id) || isInvalidId(paymentId)) return c.json({ error: "Payment not found" }, 404);
    const [row] = await db
      .delete(debtPayments)
      .where(and(eq(debtPayments.id, paymentId), eq(debtPayments.debtorId, id), eq(debtPayments.userId, c.var.user.id)))
      .returning({ id: debtPayments.id });
    if (!row) return c.json({ error: "Payment not found" }, 404);
    return c.json({ ok: true });
  });
