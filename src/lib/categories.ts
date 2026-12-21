import type { Category, Item } from "@/lib/store-data";

/** Route id for items that have no category. */
export const NO_CATEGORY_ID = "none";

export type CategorySummary = {
  id: string;
  name: string;
  count: number;
  minPrice: number | null;
  maxPrice: number | null;
};

/** Does the item belong to this category card? Items whose category was deleted count as "No category". */
export function inCategory(item: Item, categoryId: string, categories: Category[]) {
  if (categoryId !== NO_CATEGORY_ID) return item.categoryId === categoryId;
  return !item.categoryId || !categories.some((category) => category.id === item.categoryId);
}

/** One card per category in display order, plus "No category" at the end when some items have none. */
export function summarize(items: Item[], categories: Category[]): CategorySummary[] {
  const summaries: CategorySummary[] = categories.map((category) => ({
    id: category.id,
    name: category.name,
    count: 0,
    minPrice: null,
    maxPrice: null,
  }));
  const none: CategorySummary = { id: NO_CATEGORY_ID, name: "No category", count: 0, minPrice: null, maxPrice: null };
  const byId = new Map(summaries.map((summary) => [summary.id, summary]));

  for (const item of items) {
    const summary = (item.categoryId && byId.get(item.categoryId)) || none;
    summary.count += 1;
    summary.minPrice = summary.minPrice === null ? item.price : Math.min(summary.minPrice, item.price);
    summary.maxPrice = summary.maxPrice === null ? item.price : Math.max(summary.maxPrice, item.price);
  }
  return none.count > 0 ? [...summaries, none] : summaries;
}

/** Items whose name or variant contains every word typed. */
export function searchItems(items: Item[], search: string) {
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  return items
    .filter((item) => {
      const label = `${item.name} ${item.variant ?? ""}`.toLowerCase();
      return words.every((word) => label.includes(word));
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function sortByName(items: Item[]) {
  return [...items].sort((a, b) => a.name.localeCompare(b.name) || (a.variant ?? "").localeCompare(b.variant ?? ""));
}
