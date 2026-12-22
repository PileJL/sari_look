import { relations, sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  numeric,
  pgTable,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { user } from "./auth-schema.js";

// Better Auth's tables. `user` is the store: one shared account per store.
export * from "./auth-schema.js";

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull(),
};

export const categories = pgTable(
  "categories",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    sortOrder: integer("sort_order").default(0).notNull(),
    ...timestamps,
  },
  // Also serves as the index for "all categories of this store".
  (table) => [unique("categories_user_name_unique").on(table.userId, table.name)],
);

export const items = pgTable(
  "items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    // Deleting a category leaves its items as "Uncategorized".
    categoryId: uuid("category_id").references(() => categories.id, {
      onDelete: "set null",
    }),
    name: text("name").notNull(),
    // Null for items without a variant, e.g. "Yelo".
    variant: text("variant"),
    // Exact decimal. Drizzle returns it as a string, e.g. "120.00".
    price: numeric("price", { precision: 10, scale: 2 }).notNull(),
    isAvailable: boolean("is_available").default(true).notNull(),
    ...timestamps,
  },
  // nullsNotDistinct: two "Yelo" rows with no variant also count as duplicates.
  // Also serves as the index for "all items of this store".
  (table) => [
    unique("items_user_name_variant_unique")
      .on(table.userId, table.name, table.variant)
      .nullsNotDistinct(),
  ],
);

// People who owe the store. Each name appears once per store, ignoring capital letters:
// "aling nena" and "Aling Nena" are the same person. The API trims and collapses spaces.
export const debtors = pgTable(
  "debtors",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    ...timestamps,
  },
  (table) => [uniqueIndex("debtors_user_name_unique").on(table.userId, sql`lower(${table.name})`)],
);

// One row per item taken on credit. The item's name, variant and price are copied
// at the time, so the debt stays the same when the price list changes later.
export const debtEntries = pgTable(
  "debt_entries",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    debtorId: uuid("debtor_id")
      .notNull()
      .references(() => debtors.id, { onDelete: "cascade" }),
    itemName: text("item_name").notNull(),
    variant: text("variant"),
    unitPrice: numeric("unit_price", { precision: 10, scale: 2 }).notNull(),
    qty: integer("qty").notNull(),
    totalPrice: numeric("total_price", { precision: 12, scale: 2 }).notNull(),
    takenAt: timestamp("taken_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("debt_entries_debtor_idx").on(table.debtorId),
    check("debt_entries_qty_positive", sql`${table.qty} > 0`),
  ],
);

// Money paid back. Balance = sum of entries − sum of payments, and the API never lets it go below zero.
export const debtPayments = pgTable(
  "debt_payments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    debtorId: uuid("debtor_id")
      .notNull()
      .references(() => debtors.id, { onDelete: "cascade" }),
    amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
    paidAt: timestamp("paid_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("debt_payments_debtor_idx").on(table.debtorId),
    check("debt_payments_amount_positive", sql`${table.amount} > 0`),
  ],
);

export const categoriesRelations = relations(categories, ({ many }) => ({
  items: many(items),
}));

export const itemsRelations = relations(items, ({ one }) => ({
  category: one(categories, {
    fields: [items.categoryId],
    references: [categories.id],
  }),
}));
