import { router } from "expo-router";
import { useMemo, useState } from "react";
import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Icon } from "@/components/icon";
import { ItemRow } from "@/components/item-row";
import { Message } from "@/components/message";
import { SearchField } from "@/components/search-field";
import { useSyncStatus } from "@/components/sync-status";
import { useTabBarSpace } from "@/components/tab-bar";
import { radius, spacing, useColors, useTint } from "@/constants/theme";
import { authClient } from "@/lib/auth-client";
import { type CategorySummary, NO_CATEGORY_ID, searchItems, summarize } from "@/lib/categories";
import { errorMessage } from "@/lib/errors";
import { type Category, type Item, useCategories, useItems } from "@/lib/store-data";

type Row =
  | { kind: "pair"; key: string; cards: { summary: CategorySummary; index: number }[] }
  | { kind: "item"; key: string; item: Item; detail?: string };

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Magandang umaga!";
  if (hour < 18) return "Magandang hapon!";
  return "Magandang gabi!";
}

function categoryName(item: Item, categories: Category[]) {
  return categories.find((category) => category.id === item.categoryId)?.name;
}

export default function ItemsHome() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const bottomSpace = useTabBarSpace();
  const items = useItems();
  const categories = useCategories();
  const [search, setSearch] = useState("");

  const searching = search.trim().length > 0;
  const rows = useMemo<Row[]>(() => {
    const allItems = items.data ?? [];
    const allCategories = categories.data ?? [];
    if (searching) {
      return searchItems(allItems, search).map((item) => ({
        kind: "item",
        key: item.id,
        item,
        detail: categoryName(item, allCategories),
      }));
    }
    // Two category cards per row.
    const summaries = summarize(allItems, allCategories);
    const pairs: Row[] = [];
    for (let i = 0; i < summaries.length; i += 2) {
      pairs.push({
        kind: "pair",
        key: summaries[i]!.id,
        cards: summaries.slice(i, i + 2).map((summary, offset) => ({ summary, index: i + offset })),
      });
    }
    return pairs;
  }, [items.data, categories.data, search, searching]);

  if (!items.data) {
    return (
      <View style={[styles.fill, { paddingTop: insets.top }]}>
        {items.isLoading ? (
          <Message loading text="Loading prices…" />
        ) : (
          <Message title="Couldn't load prices" text={errorMessage(items.error)} actionTitle="Try again" onAction={() => items.refetch()} />
        )}
      </View>
    );
  }

  const itemCount = items.data.length;
  const categoryCount = categories.data?.length ?? 0;

  const header = (
    <View style={styles.header}>
      <Welcome />
      <Hero itemCount={itemCount} categoryCount={categoryCount} items={items} categoriesError={!!categories.error} />

      {itemCount > 0 ? (
        <SearchField value={search} onChangeText={setSearch} placeholder="Search all items" />
      ) : null}

      {itemCount > 0 || categoryCount > 0 ? (
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>{searching ? "Results" : "Categories"}</Text>
          {!searching && categoryCount > 1 ? (
            <Pressable accessibilityRole="button" hitSlop={8} onPress={() => router.push("/settings")}>
              <Text style={[styles.link, { color: colors.primary }]}>Change order</Text>
            </Pressable>
          ) : null}
        </View>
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
      refreshing={items.isRefetching}
      onRefresh={() => void Promise.all([items.refetch(), categories.refetch()])}
      ListHeaderComponent={header}
      renderItem={({ item: row }) =>
        row.kind === "item" ? (
          <ItemRow item={row.item} detail={row.detail} />
        ) : (
          <View style={styles.pair}>
            {row.cards.map(({ summary, index }) => (
              <CategoryCard key={summary.id} summary={summary} index={index} />
            ))}
            {row.cards.length === 1 ? <View style={styles.fill} /> : null}
          </View>
        )
      }
      ListEmptyComponent={
        searching ? (
          <Message title="No match" text={`Nothing matches "${search}".`} actionTitle="Clear search" onAction={() => setSearch("")} />
        ) : (
          <Message
            title="Start your price list"
            text="Add a category like Drinks or Snacks, then add the items you sell."
            actionTitle="Add a category"
            onAction={() => router.push("/categories/new")}
          />
        )
      }
    />
  );
}

function Welcome() {
  const colors = useColors();
  const { data: session } = authClient.useSession();
  return (
    <View style={styles.welcome}>
      <View style={[styles.avatar, { backgroundColor: colors.primarySoft }]}>
        <Icon name="store" size={26} color={colors.primary} />
      </View>
      <View style={styles.fill}>
        <Text style={[styles.greeting, { color: colors.textMuted }]}>{greeting()}</Text>
        <Text style={[styles.storeName, { color: colors.text }]} numberOfLines={1}>
          {session?.user.name ?? "SariLook"}
        </Text>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Store settings"
        onPress={() => router.push("/settings")}
        style={({ pressed }) => [styles.circleButton, { backgroundColor: colors.surface, boxShadow: colors.cardShadow, opacity: pressed ? 0.6 : 1 }]}
      >
        <Icon name="settings" size={22} color={colors.text} />
      </Pressable>
    </View>
  );
}

function Hero({
  itemCount,
  categoryCount,
  items,
  categoriesError,
}: {
  itemCount: number;
  categoryCount: number;
  items: ReturnType<typeof useItems>;
  categoriesError: boolean;
}) {
  const colors = useColors();
  const status = useSyncStatus({ updatedAt: items.dataUpdatedAt, isFetching: items.isFetching, hasError: !!items.error || categoriesError });

  return (
    <View style={[styles.hero, { backgroundImage: colors.gradient, boxShadow: colors.heroShadow }]}>
      {/* Soft circles for depth. */}
      <View style={[styles.bubble, styles.bubbleBig]} />
      <View style={[styles.bubble, styles.bubbleSmall]} />

      <Text style={styles.heroLabel}>Price list</Text>
      <Text style={styles.heroCount}>
        {itemCount} <Text style={styles.heroUnit}>item{itemCount === 1 ? "" : "s"}</Text>
      </Text>
      <View style={styles.heroMeta}>
        <Text style={styles.heroPill}>
          {categoryCount} categor{categoryCount === 1 ? "y" : "ies"}
        </Text>
        {status ? (
          <Text style={[styles.heroStatus, status.warn && styles.heroWarn]} numberOfLines={1}>
            {status.text}
          </Text>
        ) : null}
      </View>

      <View style={styles.heroActions}>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push("/items/new")}
          style={({ pressed }) => [styles.heroButton, { backgroundColor: "#FFFFFF", opacity: pressed ? 0.85 : 1 }]}
        >
          <Icon name="add" size={20} color={colors.primary} />
          <Text style={[styles.heroButtonText, { color: colors.primary }]}>Add item</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push("/categories/new")}
          style={({ pressed }) => [styles.heroButton, styles.heroButtonGhost, { opacity: pressed ? 0.7 : 1 }]}
        >
          <Icon name="add" size={20} color="#FFFFFF" />
          <Text style={[styles.heroButtonText, { color: "#FFFFFF" }]}>New category</Text>
        </Pressable>
      </View>
    </View>
  );
}

function CategoryCard({ summary, index }: { summary: CategorySummary; index: number }) {
  const colors = useColors();
  const tint = useTint(index);
  const none = summary.id === NO_CATEGORY_ID;
  const soft = none ? colors.surfaceMuted : tint.soft;
  const strong = none ? colors.textMuted : tint.strong;
  const countText = summary.count === 0 ? "No items yet" : `${summary.count} item${summary.count === 1 ? "" : "s"}`;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${summary.name}, ${countText}`}
      onPress={() => router.push({ pathname: "/category/[id]", params: { id: summary.id } })}
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: colors.surface, boxShadow: colors.cardShadow, opacity: pressed ? 0.7 : 1 },
      ]}
    >
      {/* Soft corner shape in the category's color, behind the icon and arrow. */}
      <View style={[styles.cardBlob, { backgroundColor: soft }]} />

      <View style={styles.cardTop}>
        <View style={[styles.cardIcon, { backgroundColor: soft }]}>
          <Icon name={none ? "folder" : "tag"} size={22} color={strong} />
        </View>
        <View style={[styles.cardArrow, { backgroundColor: colors.surface }]}>
          <Icon name="chevron" size={14} color={strong} />
        </View>
      </View>

      <View style={styles.cardBottom}>
        <Text style={[styles.cardName, { color: colors.text }]} numberOfLines={2}>
          {summary.name}
        </Text>
        <Text style={[styles.cardCount, { color: colors.textMuted }]}>{countText}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  list: { paddingHorizontal: spacing.lg, gap: spacing.md, flexGrow: 1 },
  header: { gap: spacing.lg, marginBottom: spacing.xs },

  welcome: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  avatar: { width: 50, height: 50, borderRadius: 25, alignItems: "center", justifyContent: "center" },
  greeting: { fontSize: 14 },
  storeName: { fontSize: 20, fontWeight: "800" },
  circleButton: { width: 46, height: 46, borderRadius: 23, alignItems: "center", justifyContent: "center" },

  hero: { borderRadius: radius.xl, padding: spacing.xl, gap: spacing.xs, overflow: "hidden" },
  bubble: { position: "absolute", borderRadius: 999, backgroundColor: "rgba(255, 255, 255, 0.12)" },
  bubbleBig: { width: 220, height: 220, top: -90, right: -70 },
  bubbleSmall: { width: 120, height: 120, top: 60, right: 40, backgroundColor: "rgba(255, 255, 255, 0.08)" },
  heroLabel: { color: "rgba(255, 255, 255, 0.9)", fontSize: 15, fontWeight: "600" },
  heroCount: { color: "#FFFFFF", fontSize: 42, fontWeight: "800", fontVariant: ["tabular-nums"] },
  heroUnit: { fontSize: 20, fontWeight: "700" },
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
  heroActions: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.lg },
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


  sectionHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: spacing.xs },
  sectionTitle: { fontSize: 18, fontWeight: "800" },
  link: { fontSize: 14, fontWeight: "700" },

  pair: { flexDirection: "row", gap: spacing.md },
  card: { flex: 1, minHeight: 148, borderRadius: radius.lg, padding: spacing.lg, justifyContent: "space-between", overflow: "hidden" },
  cardBlob: { position: "absolute", width: 120, height: 120, borderRadius: 60, top: -52, right: -44, opacity: 0.6 },
  cardTop: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between" },
  cardIcon: { width: 46, height: 46, borderRadius: radius.md, alignItems: "center", justifyContent: "center" },
  cardArrow: { width: 28, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  cardBottom: { gap: 2, marginTop: spacing.lg },
  cardName: { fontSize: 17, fontWeight: "800", lineHeight: 22 },
  cardCount: { fontSize: 13, fontWeight: "600", fontVariant: ["tabular-nums"] },
});
