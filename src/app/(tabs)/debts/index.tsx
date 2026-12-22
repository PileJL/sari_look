import { router } from "expo-router";
import { useMemo, useState } from "react";
import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { DebtorAvatar } from "@/components/debtor-avatar";
import { Icon } from "@/components/icon";
import { Message } from "@/components/message";
import { SearchField } from "@/components/search-field";
import { useSyncStatus } from "@/components/sync-status";
import { useTabBarSpace } from "@/components/tab-bar";
import { radius, spacing, useColors } from "@/constants/theme";
import { dayLabel, type DebtorSummary, toCents, useDebtors } from "@/lib/debts";
import { errorMessage } from "@/lib/errors";
import { formatPrice } from "@/lib/store-data";

type Row = { kind: "section"; key: string; title: string } | { kind: "debtor"; key: string; debtor: DebtorSummary };

/** Everyone who owes the store, biggest balance first, then those who are paid up. */
export default function Debts() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const bottomSpace = useTabBarSpace();
  const debtors = useDebtors();
  const [search, setSearch] = useState("");

  const all = useMemo(() => debtors.data ?? [], [debtors.data]);
  const owing = all.filter((debtor) => debtor.balance > 0);
  const totalCents = owing.reduce((sum, debtor) => sum + toCents(debtor.balance), 0);

  const rows = useMemo<Row[]>(() => {
    const words = search.toLowerCase().split(/\s+/).filter(Boolean);
    const matches = all.filter((debtor) => words.every((word) => debtor.name.toLowerCase().includes(word)));
    const unpaid = matches.filter((debtor) => debtor.balance > 0).sort((a, b) => b.balance - a.balance);
    const paidUp = matches
      .filter((debtor) => debtor.balance === 0)
      .sort((a, b) => (b.lastActivityAt ?? "").localeCompare(a.lastActivityAt ?? ""));

    const list: Row[] = [];
    if (unpaid.length > 0) {
      list.push({ kind: "section", key: "unpaid", title: "May utang" });
      list.push(...unpaid.map((debtor): Row => ({ kind: "debtor", key: debtor.id, debtor })));
    }
    if (paidUp.length > 0) {
      list.push({ kind: "section", key: "paid", title: "Paid up" });
      list.push(...paidUp.map((debtor): Row => ({ kind: "debtor", key: debtor.id, debtor })));
    }
    return list;
  }, [all, search]);

  if (!debtors.data) {
    return (
      <View style={[styles.fill, { paddingTop: insets.top }]}>
        {debtors.isLoading ? (
          <Message loading text="Loading the list…" />
        ) : (
          <Message title="Couldn't load the list" text={errorMessage(debtors.error)} actionTitle="Try again" onAction={() => debtors.refetch()} />
        )}
      </View>
    );
  }

  const searching = search.trim().length > 0;

  const header = (
    <View style={styles.header}>
      <View>
        <Text style={[styles.title, { color: colors.text }]}>Debts</Text>
        <Text style={[styles.subtitle, { color: colors.textMuted }]}>Listahan ng utang</Text>
      </View>

      <Hero totalCents={totalCents} owingCount={owing.length} debtors={debtors} />

      {all.length > 0 ? (
        <SearchField value={search} onChangeText={setSearch} placeholder="Search a name" />
      ) : null}
    </View>
  );

  return (
    <FlatList
      data={rows}
      keyExtractor={(row) => row.key}
      style={styles.fill}
      contentContainerStyle={[styles.list, { paddingTop: insets.top + spacing.md, paddingBottom: bottomSpace }]}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      refreshing={debtors.isRefetching}
      onRefresh={() => void debtors.refetch()}
      ListHeaderComponent={header}
      renderItem={({ item: row }) =>
        row.kind === "section" ? (
          <Text style={[styles.sectionTitle, { color: colors.text }]}>{row.title}</Text>
        ) : (
          <DebtorRow debtor={row.debtor} />
        )
      }
      ListEmptyComponent={
        searching ? (
          <Message title="No match" text={`No one named "${search}".`} actionTitle="Clear search" onAction={() => setSearch("")} />
        ) : (
          <Message
            title="No utang yet"
            text="When someone takes items on credit, write it down here."
            actionTitle="Add utang"
            onAction={() => router.push("/debt/new")}
          />
        )
      }
    />
  );
}

function Hero({
  totalCents,
  owingCount,
  debtors,
}: {
  totalCents: number;
  owingCount: number;
  debtors: ReturnType<typeof useDebtors>;
}) {
  const colors = useColors();
  const status = useSyncStatus({ updatedAt: debtors.dataUpdatedAt, isFetching: debtors.isFetching, hasError: !!debtors.error });

  return (
    <View style={[styles.hero, { backgroundImage: colors.gradient, boxShadow: colors.heroShadow }]}>
      <View style={[styles.bubble, styles.bubbleBig]} />
      <View style={[styles.bubble, styles.bubbleSmall]} />

      <Text style={styles.heroLabel}>Total utang</Text>
      <Text style={styles.heroAmount} adjustsFontSizeToFit numberOfLines={1}>
        {formatPrice(totalCents / 100)}
      </Text>
      <View style={styles.heroMeta}>
        <Text style={styles.heroPill}>
          {owingCount === 0 ? "No one owes" : `${owingCount} ${owingCount === 1 ? "person owes" : "people owe"}`}
        </Text>
        {status ? (
          <Text style={[styles.heroStatus, status.warn && styles.heroWarn]} numberOfLines={1}>
            {status.text}
          </Text>
        ) : null}
      </View>

      <Pressable
        accessibilityRole="button"
        onPress={() => router.push("/debt/new")}
        style={({ pressed }) => [styles.heroButton, { opacity: pressed ? 0.85 : 1 }]}
      >
        <Icon name="add" size={20} color={colors.primary} />
        <Text style={[styles.heroButtonText, { color: colors.primary }]}>Add utang</Text>
      </Pressable>
    </View>
  );
}

function DebtorRow({ debtor }: { debtor: DebtorSummary }) {
  const colors = useColors();
  const paidUp = debtor.balance === 0;
  const last = debtor.lastActivityAt ? `Last: ${dayLabel(debtor.lastActivityAt)}` : "No entries";

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${debtor.name}, ${paidUp ? "paid up" : `owes ${formatPrice(debtor.balance)}`}`}
      onPress={() => router.push({ pathname: "/debts/[id]", params: { id: debtor.id } })}
      style={({ pressed }) => [styles.row, { backgroundColor: colors.surface, boxShadow: colors.cardShadow, opacity: pressed ? 0.7 : 1 }]}
    >
      <DebtorAvatar name={debtor.name} />
      <View style={styles.rowText}>
        <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>
          {debtor.name}
        </Text>
        <Text style={[styles.sub, { color: colors.textMuted }]} numberOfLines={1}>
          {last}
        </Text>
      </View>
      {paidUp ? (
        <Text style={[styles.badge, { color: colors.success, backgroundColor: colors.successSoft }]}>Paid up</Text>
      ) : (
        <Text style={[styles.balance, { color: colors.text }]}>{formatPrice(debtor.balance)}</Text>
      )}
      <Icon name="chevron" size={16} color={colors.textMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  list: { paddingHorizontal: spacing.lg, gap: spacing.sm, flexGrow: 1 },
  header: { gap: spacing.lg, marginBottom: spacing.xs },
  title: { fontSize: 30, fontWeight: "800" },
  subtitle: { fontSize: 15 },

  hero: { borderRadius: radius.xl, padding: spacing.xl, gap: spacing.xs, overflow: "hidden" },
  bubble: { position: "absolute", borderRadius: 999, backgroundColor: "rgba(255, 255, 255, 0.12)" },
  bubbleBig: { width: 220, height: 220, top: -90, right: -70 },
  bubbleSmall: { width: 120, height: 120, top: 60, right: 40, backgroundColor: "rgba(255, 255, 255, 0.08)" },
  heroLabel: { color: "rgba(255, 255, 255, 0.9)", fontSize: 15, fontWeight: "600" },
  heroAmount: { color: "#FFFFFF", fontSize: 40, fontWeight: "800", fontVariant: ["tabular-nums"] },
  heroMeta: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  heroPill: {
    color: "#FFFFFF",
    backgroundColor: "rgba(255, 255, 255, 0.22)",
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 3,
    fontSize: 13,
    fontWeight: "700",
    overflow: "hidden",
  },
  heroStatus: { flex: 1, color: "rgba(255, 255, 255, 0.9)", fontSize: 13 },
  heroWarn: { fontWeight: "700", color: "#FFFFFF" },
  heroButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    minHeight: 46,
    borderRadius: radius.md,
    backgroundColor: "#FFFFFF",
    marginTop: spacing.lg,
  },
  heroButtonText: { fontSize: 15, fontWeight: "700" },


  sectionTitle: { fontSize: 18, fontWeight: "800", marginTop: spacing.sm, marginBottom: spacing.xs },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    borderRadius: radius.lg,
    paddingVertical: spacing.md,
    paddingLeft: spacing.md,
    paddingRight: spacing.md,
  },
  rowText: { flex: 1, gap: 2 },
  name: { fontSize: 16, fontWeight: "700" },
  sub: { fontSize: 13 },
  balance: { fontSize: 18, fontWeight: "800", fontVariant: ["tabular-nums"] },
  badge: {
    fontSize: 12,
    fontWeight: "700",
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    overflow: "hidden",
  },
});
