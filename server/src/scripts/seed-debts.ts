// Adds SAMPLE people with utang spread over past days, to preview the Debts screens.
// Every sample name ends in "(sample)", so removing them never touches real people.
// Usage: npm run db:seed-debts                  (when there is only one store)
//        npm run db:seed-debts -- store@email.com
//        npm run db:seed-debts -- --remove      (deletes the sample people again)
import { and, eq, like } from "drizzle-orm";
import { db } from "../db/index.js";
import { debtEntries, debtors, debtPayments, user } from "../db/schema.js";

const SUFFIX = " (sample)";

/** [item, variant, unit price, qty, days ago, hour of the day] */
type Taken = [string, string | null, number, number, number, number];
/** [amount, days ago, hour of the day] */
type Paid = [number, number, number];

const PEOPLE: { name: string; taken: Taken[]; paid: Paid[] }[] = [
  {
    // Paid part of it: the oldest items show as paid, one as partly paid, the newest as unpaid.
    name: "Aling Nena",
    taken: [
      ["Red Horse", "1L", 140, 2, 16, 19],
      ["Chicharon", null, 15, 2, 16, 19],
      ["Lucky Me Pancit Canton", "Calamansi", 18, 4, 9, 11],
      ["Ligo Sardines", "Red", 28, 2, 9, 11],
      ["Coca-Cola", "1.5L", 75, 1, 5, 17],
      ["Skyflakes", null, 9, 6, 1, 8],
      ["Kopiko 78", null, 35, 2, 0, 7],
    ],
    paid: [
      [300, 12, 18],
      [150, 3, 16],
    ],
  },
  {
    // Everything paid: only shows under "Paid", including a date from last year.
    name: "Mang Tonyo",
    taken: [
      ["Emperador Light", "750ml", 165, 1, 400, 20],
      ["Ginebra San Miguel", "Bilog", 85, 2, 21, 20],
      ["Piattos", "Cheese", 20, 3, 21, 20],
    ],
    paid: [
      [165, 395, 9],
      [230, 4, 10],
    ],
  },
  {
    // Paid everything off once, then took new items: the old ones show under "Bayad na".
    name: "Jun-Jun",
    taken: [
      ["Coca-Cola", "Mismo", 20, 2, 11, 16],
      ["Lucky Me Pancit Canton", "Chilimansi", 18, 3, 10, 18],
      ["Nova", "Country Cheddar", 20, 2, 2, 15],
      ["Royal", "Mismo", 20, 1, 2, 15],
      ["Argentina Corned Beef", "150g", 45, 1, 0, 12],
    ],
    paid: [[94, 7, 17]],
  },
];

function at(daysAgo: number, hour: number) {
  const date = new Date();
  date.setDate(date.getDate() - daysAgo);
  date.setHours(hour, (daysAgo * 7 + hour * 13) % 60, 0, 0);
  return date;
}

async function findStore(email: string | undefined) {
  if (email) {
    const [store] = await db.select({ id: user.id, name: user.name }).from(user).where(eq(user.email, email));
    if (!store) throw new Error("No store account with that email.");
    return store;
  }
  const stores = await db.select({ id: user.id, name: user.name }).from(user).limit(2);
  if (stores.length !== 1) throw new Error("More than one store: pass the store's email.");
  return stores[0]!;
}

async function main() {
  const args = process.argv.slice(2);
  const remove = args.includes("--remove");
  const store = await findStore(args.find((arg) => !arg.startsWith("--")));
  const samples = and(eq(debtors.userId, store.id), like(debtors.name, `%${SUFFIX}`));

  const removed = await db.delete(debtors).where(samples).returning({ id: debtors.id });
  if (remove) {
    console.log(`${store.name}: removed ${removed.length} sample people.`);
    return;
  }

  for (const person of PEOPLE) {
    const [debtor] = await db
      .insert(debtors)
      .values({ userId: store.id, name: person.name + SUFFIX })
      .returning({ id: debtors.id });
    await db.insert(debtEntries).values(
      person.taken.map(([itemName, variant, unitPrice, qty, daysAgo, hour]) => ({
        userId: store.id,
        debtorId: debtor!.id,
        itemName,
        variant,
        unitPrice: unitPrice.toFixed(2),
        qty,
        totalPrice: (unitPrice * qty).toFixed(2),
        takenAt: at(daysAgo, hour),
      })),
    );
    if (person.paid.length > 0) {
      await db.insert(debtPayments).values(
        person.paid.map(([amount, daysAgo, hour]) => ({
          userId: store.id,
          debtorId: debtor!.id,
          amount: amount.toFixed(2),
          paidAt: at(daysAgo, hour),
        })),
      );
    }
  }
  console.log(`${store.name}: added ${PEOPLE.length} sample people. Remove them with: npm run db:seed-debts -- --remove`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
