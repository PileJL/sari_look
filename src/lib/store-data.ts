import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "./api";
import { authClient } from "./auth-client";
import { clearSavedData } from "./query-client";

export type Category = {
  id: string;
  name: string;
  sortOrder: number;
};

export type Item = {
  id: string;
  name: string;
  variant: string | null;
  price: number;
  categoryId: string | null;
  isAvailable: boolean;
  updatedAt: string;
};

export type ItemInput = Pick<Item, "name" | "variant" | "price" | "categoryId" | "isAvailable">;

/** "Red Horse 1L", or just "Yelo" when there's no variant. */
export const itemLabel = (item: Pick<Item, "name" | "variant">) =>
  item.variant ? `${item.name} ${item.variant}` : item.name;

const peso = new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP" });
export const formatPrice = (price: number) => peso.format(price);

// Query keys include the store id, so one store's saved list can never
// show up for another account on the same phone.
export function useStoreId() {
  return authClient.useSession().data?.user.id;
}

const keys = {
  categories: (storeId: string | undefined) => ["categories", storeId] as const,
  items: (storeId: string | undefined) => ["items", storeId] as const,
};

export function useCategories() {
  const storeId = useStoreId();
  return useQuery({
    queryKey: keys.categories(storeId),
    queryFn: () => apiFetch<Category[]>("/api/categories"),
    enabled: !!storeId,
  });
}

export function useItems() {
  const storeId = useStoreId();
  return useQuery({
    queryKey: keys.items(storeId),
    queryFn: () => apiFetch<Item[]>("/api/items"),
    enabled: !!storeId,
  });
}

/** Refreshes both lists after any change, so every screen shows the new data. */
function useRefreshAll() {
  const queryClient = useQueryClient();
  const storeId = useStoreId();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: keys.items(storeId) }),
      queryClient.invalidateQueries({ queryKey: keys.categories(storeId) }),
    ]);
}

export const json = (method: string, body?: unknown): RequestInit => ({
  method,
  body: body === undefined ? undefined : JSON.stringify(body),
});

export function useSaveItem(id?: string) {
  const refreshAll = useRefreshAll();
  return useMutation({
    mutationFn: (input: ItemInput) =>
      id ? apiFetch<Item>(`/api/items/${id}`, json("PATCH", input)) : apiFetch<Item>("/api/items", json("POST", input)),
    onSuccess: refreshAll,
  });
}

export function useDeleteItem(id: string) {
  const refreshAll = useRefreshAll();
  return useMutation({
    mutationFn: () => apiFetch(`/api/items/${id}`, json("DELETE")),
    onSuccess: refreshAll,
  });
}

export function useSaveCategory(id?: string) {
  const refreshAll = useRefreshAll();
  return useMutation({
    mutationFn: (name: string) =>
      id
        ? apiFetch<Category>(`/api/categories/${id}`, json("PATCH", { name }))
        : apiFetch<Category>("/api/categories", json("POST", { name })),
    onSuccess: refreshAll,
  });
}

export function useDeleteCategory(id: string) {
  const refreshAll = useRefreshAll();
  return useMutation({
    mutationFn: () => apiFetch(`/api/categories/${id}`, json("DELETE")),
    onSuccess: refreshAll,
  });
}

/** Saves a new category order. Shows it immediately and rolls back if saving fails. */
export function useReorderCategories() {
  const queryClient = useQueryClient();
  const storeId = useStoreId();
  const key = keys.categories(storeId);
  return useMutation({
    mutationFn: (ordered: Category[]) =>
      apiFetch("/api/categories/order", json("PUT", { ids: ordered.map((category) => category.id) })),
    onMutate: async (ordered) => {
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<Category[]>(key);
      queryClient.setQueryData<Category[]>(
        key,
        ordered.map((category, sortOrder) => ({ ...category, sortOrder })),
      );
      return { previous };
    },
    onError: (_error, _ordered, context) => {
      if (context?.previous) queryClient.setQueryData(key, context.previous);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: key }),
  });
}

/** Logs out and forgets the saved lists. */
export async function signOut() {
  await authClient.signOut();
  await clearSavedData();
}
