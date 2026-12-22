import { router, Stack, useLocalSearchParams } from "expo-router";
import * as Haptics from "expo-haptics";
import { useMemo, useState } from "react";
import { Alert, FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { DebtorAvatar } from "@/components/debtor-avatar";
import { Icon, type IconName } from "@/components/icon";
import { Message } from "@/components/message";
import { useTabBarSpace } from "@/components/tab-bar";
import { radius, spacing, useColors } from "@/constants/theme";
import {
  dayLabel,
  dayTitle,
  type DebtEntry,
  type DebtorDetail,
  type DebtPayment,
  type DebtRound,
  splitRounds,
  timeLabel,
  toCents,
  useDebtor,
  useDeleteEntry,
  useDeletePayment,
} from "@/lib/debts";
import { errorMessage } from "@/lib/errors";
import { formatPrice, itemLabel } from "@/lib/store-data";

type DayGroup = { key: string; title: string; total: number; entries: DebtEntry[] };
type Section = "items" | "payments" | "settled";

type Row =
  | { kind: "section"; key: string; section: Section; title: string; detail: string; amount?: number }
  | { kind: "day"; key: string; group: DayGroup }
  | { kind: "payments"; key: string; payments: DebtPayment[] }
  | { kind: "round"; key: string; round: DebtRound };

/** Newest day first, newest item first inside each day (the API sends entries newest first). */
function byDay(entries: DebtEntry[]): DayGroup[] {
  const groups: DayGroup[] = [];
  for (const entry of entries) {
    const title = dayTitle(entry.takenAt);
    let group = groups.at(-1);
    if (group?.title !== title) {
      group = { key: entry.id, title, total: 0, entries: [] };
      groups.push(group);
    }
    group.entries.push(entry);
    group.total = (toCents(group.total) + toCents(entry.totalPrice)) / 100;
  }
  return groups;
}

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

/**
 * What's still being paid off: its items by day, then the payments made on it so far.
 * Below that, every stretch that was paid in full, folded into one card each.
 */
function historyRows(open: DebtRound, settled: DebtRound[]): Row[] {
  const rows: Row[] = [];
  if (open.entries.length > 0) {
    rows.push({
      kind: "section",
      key: "items",
      section: "items",
      title: "Mga kinuha",
      detail: plural(open.entries.length, "item"),
      amount: open.taken,
    });
    for (const group of byDay(open.entries)) rows.push({ kind: "day", key: `day-${group.key}`, group });
  }
  if (open.payments.length > 0) {
    rows.push({
      kind: "section",
      key: "payments",
      section: "payments",
      title: "Mga bayad",
      detail: plural(open.payments.length, "payment"),
      amount: open.paid,
    });
    rows.push({ kind: "payments", key: "payment-list", payments: open.payments });
  }
  if (settled.length > 0) {
    rows.push({ kind: "section", key: "settled", section: "settled", title: "Bayad na", detail: "Paid in full · tap to see the items" });
    for (const round of settled) rows.push({ kind: "round", key: `round-${round.paidOffAt}`, round });
  }
  return rows;
}

export default function DebtorPage() {
  const colors = useColors();
  const bottomSpace = useTabBarSpace();
  const { id } = useLocalSearchParams<{ id: string }>();
  const debtor = useDebtor(id);
  const removeEntry = useDeleteEntry(id);
  const removePayment = useDeletePayment(id);
  const rounds = useMemo(() => (debtor.data ? splitRounds(debtor.data) : null), [debtor.data]);
  const rows = useMemo(() => (rounds ? historyRows(rounds.open, rounds.settled) : []), [rounds]);

  const header = (
    <Stack.Screen
      options={{
        title: debtor.data?.name ?? "",
        headerRight: debtor.data
          ? () => (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Rename or delete ${debtor.data?.name}`}
                hitSlop={8}
                onPress={() => router.push({ pathname: "/debtors/[id]", params: { id } })}
                style={({ pressed }) => [styles.headerButton, { backgroundColor: colors.surface, opacity: pressed ? 0.6 : 1 }]}
              >
                <Icon name="edit" size={18} color={colors.text} />
              </Pressable>
            )
          : undefined,
      }}
    />
  );

  if (!debtor.data || !rounds) {
    return (
      <>
        {header}
        {debtor.isLoading ? (
          <Message loading />
        ) : (
          <Message
            title="Couldn't open this person"
            text={errorMessage(debtor.error)}
            actionTitle="Try again"
            onAction={() => debtor.refetch()}
          />
        )}
      </>
    );
  }

  function confirmRemoveEntry(entry: DebtEntry) {
    Alert.alert("Remove this item?", `${itemLabel({ name: entry.itemName, variant: entry.variant })} · ${formatPrice(entry.totalPrice)}`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Remove",
        style: "destructive",
        onPress: () =>
          removeEntry.mutate(entry.id, {
            onSuccess: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}),
            onError: (error) => Alert.alert("Couldn't remove it", errorMessage(error)),
          }),
      },
    ]);
  }

  function confirmRemovePayment(payment: DebtPayment) {
    Alert.alert("Remove this payment?", `${formatPrice(payment.amount)} on ${dayLabel(payment.paidAt)}`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Remove",
        style: "destructive",
        onPress: () =>
          removePayment.mutate(payment.id, {
            onSuccess: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}),
            onError: (error) => Alert.alert("Couldn't remove it", errorMessage(error)),
          }),
      },
    ]);
  }

  return (
    <>
      {header}
      <FlatList
        data={rows}
        keyExtractor={(row) => row.key}
        contentContainerStyle={[styles.list, { paddingBottom: bottomSpace }]}
        refreshing={debtor.isRefetching}
        onRefresh={() => void debtor.refetch()}
        ListHeaderComponent={<Summary debtor={debtor.data} open={rounds.open} lastPaidOff={rounds.settled[0]?.paidOffAt ?? null} />}
        renderItem={({ item: row }) => {
          if (row.kind === "section") return <SectionHeader row={row} />;
          if (row.kind === "day") return <DayCard group={row.group} onLongPress={confirmRemoveEntry} />;
          if (row.kind === "round") return <RoundCard round={row.round} onLongPressEntry={confirmRemoveEntry} onLongPressPayment={confirmRemovePayment} />;
          return <PaymentsCard payments={row.payments} onLongPress={confirmRemovePayment} />;
        }}
        ListFooterComponent={
          rows.length > 0 ? <Text style={[styles.footer, { color: colors.textMuted }]}>Press and hold an item or payment to remove it.</Text> : undefined
        }
        ListEmptyComponent={<Message title="Nothing written down yet" />}
      />
    </>
  );
}

function Summary({ debtor, open, lastPaidOff }: { debtor: DebtorDetail; open: DebtRound; lastPaidOff: string | null }) {
  const colors = useColors();
  const paidUp = debtor.balance === 0;

  return (
    <View style={styles.summary}>
      <View style={[styles.hero, { backgroundImage: colors.gradient, boxShadow: colors.heroShadow }]}>
        <View style={[styles.bubble, styles.bubbleBig]} />
        <View style={styles.heroTop}>
          <View style={styles.avatarRing}>
            <DebtorAvatar name={debtor.name} size={44} />
          </View>
          <View style={styles.fill}>
            <Text style={styles.heroLabel}>{paidUp ? "Paid up" : "Utang"}</Text>
            <Text style={styles.heroAmount} adjustsFontSizeToFit numberOfLines={1}>
              {formatPrice(debtor.balance)}
            </Text>
          </View>
        </View>
        <Text style={styles.heroMeta}>
          {paidUp
            ? lastPaidOff
              ? `Paid in full · ${dayTitle(lastPaidOff)}`
              : "Nothing owed"
            : `Taken ${formatPrice(open.taken)} · Paid ${formatPrice(open.paid)}`}
        </Text>

        <View style={styles.heroActions}>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push({ pathname: "/debt/new", params: { debtorId: debtor.id } })}
            style={({ pressed }) => [styles.heroButton, { backgroundColor: "#FFFFFF", opacity: pressed ? 0.85 : 1 }]}
          >
            <Icon name="add" size={20} color={colors.primary} />
            <Text style={[styles.heroButtonText, { color: colors.primary }]}>Add utang</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: paidUp }}
            disabled={paidUp}
            onPress={() => router.push({ pathname: "/debt/pay", params: { debtorId: debtor.id } })}
            style={({ pressed }) => [styles.heroButton, styles.heroButtonGhost, { opacity: paidUp ? 0.45 : pressed ? 0.7 : 1 }]}
          >
            <Icon name="cash" size={20} color="#FFFFFF" />
            <Text style={[styles.heroButtonText, { color: "#FFFFFF" }]}>Bayad</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const sectionLook: Record<Section, { icon: IconName; color: "primary" | "success" | "textMuted" }> = {
  items: { icon: "tag", color: "primary" },
  payments: { icon: "cash", color: "success" },
  settled: { icon: "check", color: "textMuted" },
};

function SectionHeader({ row }: { row: Extract<Row, { kind: "section" }> }) {
  const colors = useColors();
  const look = sectionLook[row.section];
  const color = colors[look.color];
  return (
    <View style={styles.section}>
      <View style={[styles.sectionDot, { backgroundColor: color }]}>
        <Icon name={look.icon} size={14} color="#FFFFFF" />
      </View>
      <View style={styles.fill}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>{row.title}</Text>
        <Text style={[styles.sectionDetail, { color: colors.textMuted }]}>{row.detail}</Text>
      </View>
      {row.amount !== undefined ? <Text style={[styles.sectionAmount, { color }]}>{formatPrice(row.amount)}</Text> : null}
    </View>
  );
}

function DayCard({ group, onLongPress }: { group: DayGroup; onLongPress: (entry: DebtEntry) => void }) {
  const colors = useColors();
  return (
    <View style={[styles.card, { backgroundColor: colors.surface, boxShadow: colors.cardShadow }]}>
      <View style={[styles.cardHead, { borderBottomColor: colors.border }]}>
        <Text style={[styles.cardDay, { color: colors.text }]}>{group.title}</Text>
        <Text style={[styles.cardTotal, { color: colors.textMuted }]}>{formatPrice(group.total)}</Text>
      </View>
      {group.entries.map((entry, index) => (
        <EntryRow key={entry.id} entry={entry} first={index === 0} onLongPress={() => onLongPress(entry)} />
      ))}
    </View>
  );
}

function EntryRow({
  entry,
  first,
  withDay,
  onLongPress,
}: {
  entry: DebtEntry;
  first: boolean;
  /** Show the date too, where the rows aren't under a day heading. */
  withDay?: boolean;
  onLongPress: () => void;
}) {
  const colors = useColors();
  const label = itemLabel({ name: entry.itemName, variant: entry.variant });
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}, ${entry.qty} times ${formatPrice(entry.unitPrice)}, ${formatPrice(entry.totalPrice)}`}
      accessibilityHint="Press and hold to remove"
      onLongPress={onLongPress}
      style={({ pressed }) => [
        styles.row,
        !first && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
        { backgroundColor: pressed ? colors.surfaceMuted : undefined },
      ]}
    >
      <View style={[styles.rowIcon, { backgroundColor: colors.primarySoft }]}>
        <Icon name="tag" size={16} color={colors.primary} />
      </View>
      <View style={styles.rowText}>
        <Text style={[styles.rowName, { color: colors.text }]} numberOfLines={2}>
          {label}
        </Text>
        <Text style={[styles.rowSub, { color: colors.textMuted }]}>
          {entry.qty} × {formatPrice(entry.unitPrice)} · {withDay ? `${dayTitle(entry.takenAt)}, ` : ""}
          {timeLabel(entry.takenAt)}
        </Text>
      </View>
      <Text style={[styles.rowAmount, { color: colors.text }]}>{formatPrice(entry.totalPrice)}</Text>
    </Pressable>
  );
}

function PaymentRow({ payment, first, onLongPress }: { payment: DebtPayment; first: boolean; onLongPress: () => void }) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Payment of ${formatPrice(payment.amount)}, ${dayTitle(payment.paidAt)}`}
      accessibilityHint="Press and hold to remove"
      onLongPress={onLongPress}
      style={({ pressed }) => [
        styles.row,
        !first && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
        { backgroundColor: pressed ? colors.surfaceMuted : undefined },
      ]}
    >
      <View style={[styles.rowIcon, { backgroundColor: colors.successSoft }]}>
        <Icon name="cash" size={16} color={colors.success} />
      </View>
      <View style={styles.rowText}>
        <Text style={[styles.rowName, { color: colors.text }]}>{dayTitle(payment.paidAt)}</Text>
        <Text style={[styles.rowSub, { color: colors.textMuted }]}>{timeLabel(payment.paidAt)}</Text>
      </View>
      <Text style={[styles.rowAmount, { color: colors.success }]}>−{formatPrice(payment.amount)}</Text>
    </Pressable>
  );
}

function PaymentsCard({ payments, onLongPress }: { payments: DebtPayment[]; onLongPress: (payment: DebtPayment) => void }) {
  const colors = useColors();
  return (
    <View style={[styles.card, { backgroundColor: colors.surface, boxShadow: colors.cardShadow }]}>
      {payments.map((payment, index) => (
        <PaymentRow key={payment.id} payment={payment} first={index === 0} onLongPress={() => onLongPress(payment)} />
      ))}
    </View>
  );
}

/** One paid-off stretch: folded to a single line, tap to see its items and payments. */
function RoundCard({
  round,
  onLongPressEntry,
  onLongPressPayment,
}: {
  round: DebtRound;
  onLongPressEntry: (entry: DebtEntry) => void;
  onLongPressPayment: (payment: DebtPayment) => void;
}) {
  const colors = useColors();
  const [open, setOpen] = useState(false);
  const from = round.entries.at(-1)!.takenAt;
  const fromLabel = dayTitle(from);
  const paidLabel = dayTitle(round.paidOffAt!);

  return (
    <View style={[styles.card, { backgroundColor: colors.surface, boxShadow: colors.cardShadow }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`Paid in full ${paidLabel}, ${plural(round.entries.length, "item")}, ${formatPrice(round.taken)}`}
        onPress={() => setOpen(!open)}
        style={({ pressed }) => [styles.row, { backgroundColor: pressed ? colors.surfaceMuted : undefined }]}
      >
        <View style={[styles.rowIcon, { backgroundColor: colors.successSoft }]}>
          <Icon name="check" size={16} color={colors.success} />
        </View>
        <View style={styles.rowText}>
          <Text style={[styles.rowName, { color: colors.text }]}>Paid {paidLabel}</Text>
          <Text style={[styles.rowSub, { color: colors.textMuted }]}>
            {plural(round.entries.length, "item")} · {fromLabel === paidLabel ? "same day" : `since ${fromLabel}`}
          </Text>
        </View>
        <Text style={[styles.rowAmount, { color: colors.textMuted }]}>{formatPrice(round.taken)}</Text>
        <View style={{ transform: [{ rotate: open ? "180deg" : "0deg" }] }}>
          <Icon name="expand" size={20} color={colors.textMuted} />
        </View>
      </Pressable>
      {open ? (
        <View style={[styles.roundBody, { backgroundColor: colors.surfaceMuted, borderTopColor: colors.border }]}>
          {round.entries.map((entry, index) => (
            <EntryRow key={entry.id} entry={entry} first={index === 0} withDay onLongPress={() => onLongPressEntry(entry)} />
          ))}
          {round.payments.map((payment) => (
            <PaymentRow key={payment.id} payment={payment} first={false} onLongPress={() => onLongPressPayment(payment)} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  list: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, gap: spacing.sm, flexGrow: 1 },
  headerButton: { width: 38, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center" },

  summary: { gap: spacing.lg, marginBottom: spacing.xs },
  hero: { borderRadius: radius.xl, padding: spacing.xl, gap: spacing.sm, overflow: "hidden" },
  bubble: { position: "absolute", borderRadius: 999, backgroundColor: "rgba(255, 255, 255, 0.12)" },
  bubbleBig: { width: 220, height: 220, top: -90, right: -70 },
  heroTop: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  avatarRing: { padding: 3, borderRadius: 30, backgroundColor: "rgba(255, 255, 255, 0.35)" },
  heroLabel: { color: "rgba(255, 255, 255, 0.9)", fontSize: 15, fontWeight: "600" },
  heroAmount: { color: "#FFFFFF", fontSize: 36, fontWeight: "800", fontVariant: ["tabular-nums"] },
  heroMeta: { color: "rgba(255, 255, 255, 0.9)", fontSize: 13, fontWeight: "600", fontVariant: ["tabular-nums"] },
  heroActions: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.md },
  heroButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    minHeight: 46,
    borderRadius: radius.md,
  },
  heroButtonGhost: { backgroundColor: "rgba(255, 255, 255, 0.2)" },
  heroButtonText: { fontSize: 15, fontWeight: "700" },

  section: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginTop: spacing.lg, minHeight: 44 },
  sectionDot: { width: 26, height: 26, borderRadius: 13, alignItems: "center", justifyContent: "center" },
  sectionTitle: { fontSize: 18, fontWeight: "800" },
  sectionDetail: { fontSize: 13 },
  sectionAmount: { fontSize: 18, fontWeight: "800", fontVariant: ["tabular-nums"] },

  card: { borderRadius: radius.lg, overflow: "hidden" },
  cardHead: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  cardDay: { fontSize: 15, fontWeight: "800" },
  cardTotal: { fontSize: 14, fontWeight: "700", fontVariant: ["tabular-nums"] },

  row: { flexDirection: "row", alignItems: "center", gap: spacing.md, paddingHorizontal: spacing.md, paddingVertical: spacing.md - 2 },
  rowIcon: { width: 32, height: 32, borderRadius: radius.sm, alignItems: "center", justifyContent: "center" },
  rowText: { flex: 1, gap: 2 },
  rowName: { fontSize: 16, fontWeight: "700" },
  rowSub: { fontSize: 13, fontVariant: ["tabular-nums"] },
  rowAmount: { fontSize: 16, fontWeight: "800", fontVariant: ["tabular-nums"] },

  roundBody: { borderTopWidth: StyleSheet.hairlineWidth },

  footer: { fontSize: 13, textAlign: "center", marginTop: spacing.lg },
});
