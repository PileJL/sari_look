// Fills a store with SAMPLE categories and items. Prices are made up.
// Usage: npm run db:seed -- store@email.com
// Safe to run twice: rows that already exist are skipped.
import { and, eq, inArray } from "drizzle-orm";
import { db } from "../db/index.js";
import { categories, items, user } from "../db/schema.js";

type Sample = [name: string, variant: string | null, price: number];

const SAMPLE: Record<string, Sample[]> = {
  Drinks: [
    ["Coca-Cola", "Mismo", 20],
    ["Coca-Cola", "1.5L", 75],
    ["Royal", "Mismo", 20],
    ["Sprite", "1.5L", 75],
    ["C2 Green Tea", "500ml", 30],
    ["Kopiko 78", null, 35],
    ["Nature's Spring", "500ml", 15],
  ],
  "Alak at Beer": [
    ["Red Horse", "500ml", 75],
    ["Red Horse", "1L", 140],
    ["San Miguel Pale Pilsen", "320ml", 55],
    ["Emperador Light", "750ml", 165],
    ["Ginebra San Miguel", "Bilog", 85],
  ],
  "Noodles at De Lata": [
    ["Lucky Me Pancit Canton", "Original", 18],
    ["Lucky Me Pancit Canton", "Calamansi", 18],
    ["Lucky Me Pancit Canton", "Chilimansi", 18],
    ["Payless Xtra Big", null, 22],
    ["Ligo Sardines", "Red", 28],
    ["Argentina Corned Beef", "150g", 45],
    ["Century Tuna", "Hot & Spicy", 42],
  ],
  Snacks: [
    ["Piattos", "Cheese", 20],
    ["Nova", "Country Cheddar", 20],
    ["Skyflakes", null, 9],
    ["Rebisco", "Choco", 9],
    ["Chippy", "BBQ", 15],
  ],
  "Kape at Gatas": [
    ["Nescafé Classic", "Stick", 3],
    ["Great Taste White", "Sachet", 12],
    ["Bear Brand", "33g", 15],
    ["Milo", "24g", 12],
  ],
  "Gamit sa Bahay": [
    ["Safeguard", "Pure White", 35],
    ["Surf Powder", "Sachet", 9],
    ["Joy Dishwashing", "Sachet", 7],
    ["Colgate", "Sachet", 10],
    ["Kandila", null, 8],
  ],
  Yelo: [
    ["Yelo", "Tube", 10],
    ["Yelo", "Bloke", 30],
  ],
};

async function main() {
  const email = process.argv[2];
  if (!email) throw new Error("Usage: npm run db:seed -- store@email.com");

  const [store] = await db.select({ id: user.id, name: user.name }).from(user).where(eq(user.email, email));
  if (!store) throw new Error(`No store account with email ${email}`);

  const names = Object.keys(SAMPLE);
  await db
    .insert(categories)
    .values(names.map((name, sortOrder) => ({ userId: store.id, name, sortOrder })))
    .onConflictDoNothing();
  const categoryRows = await db
    .select({ id: categories.id, name: categories.name })
    .from(categories)
    .where(and(eq(categories.userId, store.id), inArray(categories.name, names)));
  const categoryId = new Map(categoryRows.map((row) => [row.name, row.id]));

  const rows = Object.entries(SAMPLE).flatMap(([category, samples]) =>
    samples.map(([name, variant, price]) => ({
      userId: store.id,
      categoryId: categoryId.get(category) ?? null,
      name,
      variant,
      price: price.toFixed(2),
    })),
  );
  const inserted = await db.insert(items).values(rows).onConflictDoNothing().returning({ id: items.id });

  console.log(`${store.name}: ${names.length} categories, ${inserted.length} new items (${rows.length - inserted.length} already there).`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
