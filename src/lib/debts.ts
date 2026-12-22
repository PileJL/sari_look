import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "./api";
import { json, useStoreId } from "./store-data";

export type DebtorSummary = {
  id: string;
  name: string;
  totalOwed: number;
  totalPaid: number;
  /** What's still owed. Never below zero: the server blocks overpaying. */
  balance: number;
  /** Last item taken or payment made. */
  lastActivityAt: string | null;
};

export type DebtEntry = {
  id: string;
  itemName: string;
  variant: string | null;
  unitPrice: number;
  qty: number;
  totalPrice: number;
  takenAt: string;
};

export type DebtPayment = { id: string; amount: number; paidAt: string };

export type DebtorDetail = DebtorSummary & { entries: DebtEntry[]; payments: DebtPayment[] };

/** One item to write down: copied from the price list, or typed by hand. */
export type EntryInput = { itemName: string; variant: string | null; unitPrice: number; qty: number };

/** An item on the utang being written, before it is saved. */
export type DebtLine = EntryInput & { key: string };

/** Same item at the same price: picking it again adds to its quantity instead of a new line. */
export const sameLine = (a: Omit<EntryInput, "qty">, b: Omit<EntryInput, "qty">) =>
  a.itemName === b.itemName && (a.variant ?? null) === (b.variant ?? null) && a.unitPrice === b.unitPrice;

/** Peso amounts are added up in centavos so ₱0.10 × 3 is exactly ₱0.30. */
export const toCents = (amount: number) => Math.round(amount * 100);
export const lineTotal = (entry: Pick<EntryInput, "unitPrice" | "qty">) => (toCents(entry.unitPrice) * entry.qty) / 100;

/** "Aling Nena" → "AN", "Tonyo" → "TO". */
export function initials(name: string) {
  const words = name.split(/\s+/).filter(Boolean);
  if (words.length >= 2) return (words[0]![0]! + words[1]![0]!).toUpperCase();
  return name.slice(0, 2).toUpperCase();
}

const dayFormat = new Intl.DateTimeFormat("en-PH", { month: "short", day: "numeric" });
const dayYearFormat = new Intl.DateTimeFormat("en-PH", { month: "short", day: "numeric", year: "numeric" });
const timeFormat = new Intl.DateTimeFormat("en-PH", { hour: "numeric", minute: "2-digit" });

const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();

/** "Today", "Yesterday", "Dec 3", or "Dec 3, 2025" for another year. */
export function dayLabel(iso: string) {
  const date = new Date(iso);
  const days = Math.round((startOfDay(new Date()) - startOfDay(date)) / 86_400_000);
  if (days === 0) return "Today";
  if (days === 1) return "Yesterday";
  return (date.getFullYear() === new Date().getFullYear() ? dayFormat : dayYearFormat).format(date);
}

export const timeLabel = (iso: string) => timeFormat.format(new Date(iso));

const weekdayFormat = new Intl.DateTimeFormat("en-PH", { weekday: "short", month: "short", day: "numeric" });
const weekdayYearFormat = new Intl.DateTimeFormat("en-PH", { weekday: "short", month: "short", day: "numeric", year: "numeric" });

/** A day heading: "Today", "Yesterday", "Fri, Dec 19", or "Wed, Nov 19, 2025" for another year. */
export function dayTitle(iso: string) {
  const label = dayLabel(iso);
  if (label === "Today" || label === "Yesterday") return label;
  const date = new Date(iso);
  return (date.getFullYear() === new Date().getFullYear() ? weekdayFormat : weekdayYearFormat).format(date);
}

/** Items and payments from one stretch of utang. Lists are newest first, like the API sends them. */
export type DebtRound = {
  entries: DebtEntry[];
  payments: DebtPayment[];
  taken: number;
  paid: number;
  /** When the balance reached zero, or null while something is still owed. */
  paidOffAt: string | null;
};

/**
 * Splits the history at every point the balance reached zero. Everything before such a
 * point was paid in full; only what came after it is still being paid off.
 * Returns the current (open) round and the paid-off rounds, newest first.
 */
export function splitRounds(debtor: Pick<DebtorDetail, "entries" | "payments">) {
  // Oldest first. At the same moment an item counts before a payment.
  const events = [
    ...debtor.entries.map((entry) => ({ at: entry.takenAt, order: 0, entry, payment: null })),
    ...debtor.payments.map((payment) => ({ at: payment.paidAt, order: 1, entry: null, payment })),
  ].sort((a, b) => a.at.localeCompare(b.at) || a.order - b.order);

  const settled: DebtRound[] = [];
  let entries: DebtEntry[] = [];
  let payments: DebtPayment[] = [];
  let takenCents = 0;
  let paidCents = 0;

  for (const event of events) {
    if (event.entry) {
      entries.unshift(event.entry);
      takenCents += toCents(event.entry.totalPrice);
    } else if (event.payment) {
      payments.unshift(event.payment);
      paidCents += toCents(event.payment.amount);
      if (paidCents >= takenCents && entries.length > 0) {
        settled.unshift({ entries, payments, taken: takenCents / 100, paid: paidCents / 100, paidOffAt: event.at });
        entries = [];
        payments = [];
        takenCents = 0;
        paidCents = 0;
      }
    }
  }
  const open: DebtRound = { entries, payments, taken: takenCents / 100, paid: paidCents / 100, paidOffAt: null };
  return { open, settled };
}

/** Names match ignoring capitals and extra spaces, like the server's unique rule. */
export const sameName = (a: string, b: string) =>
  a.trim().replace(/\s+/g, " ").toLowerCase() === b.trim().replace(/\s+/g, " ").toLowerCase();

const keys = {
  all: (storeId: string | undefined) => ["debtors", storeId] as const,
  one: (storeId: string | undefined, id: string) => ["debtors", storeId, id] as const,
};

export function useDebtors() {
  const storeId = useStoreId();
  return useQuery({
    queryKey: keys.all(storeId),
    queryFn: () => apiFetch<DebtorSummary[]>("/api/debtors"),
    enabled: !!storeId,
  });
}

export function useDebtor(id: string) {
  const storeId = useStoreId();
  return useQuery({
    queryKey: keys.one(storeId, id),
    queryFn: () => apiFetch<DebtorDetail>(`/api/debtors/${id}`),
    enabled: !!storeId && !!id,
  });
}

/** Refreshes the list and every person's page, since a change to one changes the totals. */
function useRefreshDebts() {
  const queryClient = useQueryClient();
  const storeId = useStoreId();
  return () => queryClient.invalidateQueries({ queryKey: keys.all(storeId) });
}

/**
 * Writes down items taken on credit. With a debtorId they go to that person; with a name,
 * the server finds the person (ignoring capitals) or adds them to the list.
 */
export function useAddDebt() {
  const refresh = useRefreshDebts();
  return useMutation({
    mutationFn: ({ debtorId, name, entries }: { debtorId?: string; name?: string; entries: EntryInput[] }) =>
      debtorId
        ? apiFetch<{ id: string }>(`/api/debtors/${debtorId}/entries`, json("POST", { entries }))
        : apiFetch<{ id: string; created: boolean }>("/api/debtors", json("POST", { name, entries })),
    onSuccess: refresh,
  });
}

export function useAddPayment(debtorId: string) {
  const refresh = useRefreshDebts();
  return useMutation({
    mutationFn: (amount: number) => apiFetch(`/api/debtors/${debtorId}/payments`, json("POST", { amount })),
    onSuccess: refresh,
  });
}

export function useDeleteEntry(debtorId: string) {
  const refresh = useRefreshDebts();
  return useMutation({
    mutationFn: (entryId: string) => apiFetch(`/api/debtors/${debtorId}/entries/${entryId}`, json("DELETE")),
    onSuccess: refresh,
  });
}

export function useDeletePayment(debtorId: string) {
  const refresh = useRefreshDebts();
  return useMutation({
    mutationFn: (paymentId: string) => apiFetch(`/api/debtors/${debtorId}/payments/${paymentId}`, json("DELETE")),
    onSuccess: refresh,
  });
}

export function useRenameDebtor(debtorId: string) {
  const refresh = useRefreshDebts();
  return useMutation({
    mutationFn: (name: string) => apiFetch(`/api/debtors/${debtorId}`, json("PATCH", { name })),
    onSuccess: refresh,
  });
}

export function useDeleteDebtor(debtorId: string) {
  const queryClient = useQueryClient();
  const storeId = useStoreId();
  return useMutation({
    mutationFn: () => apiFetch(`/api/debtors/${debtorId}`, json("DELETE")),
    onSuccess: () => {
      // Forget the deleted page instead of refetching it into a 404.
      queryClient.removeQueries({ queryKey: keys.one(storeId, debtorId) });
      return queryClient.invalidateQueries({ queryKey: keys.all(storeId) });
    },
  });
}
