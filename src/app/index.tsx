import { router, Stack } from "expo-router";
import { useMemo, useState } from "react";
import { Pressable, SectionList, StyleSheet, Text, TextInput, View } from "react-native";
import { AskPanel } from "@/components/ask-panel";
import { HeaderButton } from "@/components/header-button";
import { Message } from "@/components/message";
import { SyncStatus } from "@/components/sync-status";
import { radius, spacing, useColors } from "@/constants/theme";
import { errorMessage } from "@/lib/errors";
import { type Category, formatPrice, type Item, itemLabel, useCategories, useItems } from "@/lib/store-data";

type Section = { key: string; title: string; data: Item[] };

/** Groups items under their categories in display order; items without one go last. */
function groupItems(items: Item[], categories: Category[], search: string): Section[] {
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  const matches = (item: Item) => {
    const label = itemLabel(item).toLowerCase();
    return words.every((word) => label.includes(word));
  };

  const byCategory = new Map<string | null, Item[]>();
  for (const item of items) {
    if (!matches(item)) continue;
    const known = item.categoryId && categories.some((c) => c.id === item.categoryId);
    const key = known ? item.categoryId : null;
    byCategory.set(key, [...(byCategory.get(key) ?? []), item]);
  }

  const sections: Section[] = categories
    .filter((category) => byCategory.has(category.id))
    .map((category) => ({ key: category.id, title: category.name, data: byCategory.get(category.id)! }));
  const uncategorized = byCategory.get(null);
  if (uncategorized) sections.push({ key: "none", title: "No category", data: uncategorized });
  return sections;
}

export default function PriceList() {
  const colors = useColors();
  const items = useItems();
  const categories = useCategories();
  const [search, setSearch] = useState("");

  const sections = useMemo(
    () => groupItems(items.data ?? [], categories.data ?? [], search),
    [items.data, categories.data, search],
  );

  const header = (
    <Stack.Screen
      options={{
        headerLeft: () => <HeaderButton title="Categories" onPress={() => router.push("/categories")} />,
        headerRight: () => <HeaderButton title="Add" onPress={() => router.push("/items/new")} />,
        headerTitleAlign: "center",
      }}
    />
  );

  // First load with nothing saved yet.
  if (!items.data) {
    return (
      <>
        {header}
        {items.isLoading ? (
          <Message loading text="Loading prices…" />
        ) : (
          <Message
            title="Couldn't load prices"
            text={errorMessage(items.error)}
            actionTitle="Try again"
            onAction={() => items.refetch()}
          />
        )}
      </>
    );
  }

  const refresh = () => Promise.all([items.refetch(), categories.refetch()]);
  const hasItems = items.data.length > 0;

  return (
    <>
      {header}
      <View style={styles.top}>
        {hasItems ? (
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search items"
            placeholderTextColor={colors.textMuted}
            clearButtonMode="while-editing"
            autoCorrect={false}
            style={[styles.search, { color: colors.text, backgroundColor: colors.surface, borderColor: colors.border }]}
          />
        ) : null}
      </View>
      <SyncStatus
        updatedAt={items.dataUpdatedAt}
        isFetching={items.isFetching}
        hasError={!!items.error || !!categories.error}
      />
      <SectionList
        sections={sections}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        refreshing={items.isRefetching}
        onRefresh={refresh}
        stickySectionHeadersEnabled
        renderSectionHeader={({ section }) => (
          <Text style={[styles.sectionTitle, { color: colors.textMuted, backgroundColor: colors.background }]}>
            {section.title}
          </Text>
        )}
        renderItem={({ item }) => <ItemRow item={item} />}
        ListEmptyComponent={
          hasItems ? (
            <Message title="No match" text={`Nothing matches "${search}".`} actionTitle="Clear search" onAction={() => setSearch("")} />
          ) : (
            <Message
              title="No items yet"
              text="Add the items you sell and their prices."
              actionTitle="Add an item"
              onAction={() => router.push("/items/new")}
            />
          )
        }
      />
      {hasItems ? <AskPanel /> : null}
    </>
  );
}

function ItemRow({ item }: { item: Item }) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${itemLabel(item)}, ${formatPrice(item.price)}${item.isAvailable ? "" : ", unavailable"}`}
      onPress={() => router.push({ pathname: "/items/[id]", params: { id: item.id } })}
      style={({ pressed }) => [
        styles.row,
        { backgroundColor: colors.surface, borderColor: colors.border, opacity: pressed ? 0.6 : 1 },
      ]}
    >
      <View style={[styles.rowText, !item.isAvailable && styles.dimmed]}>
        <Text style={[styles.name, { color: colors.text }]}>{item.name}</Text>
        {item.variant ? <Text style={[styles.variant, { color: colors.textMuted }]}>{item.variant}</Text> : null}
        {!item.isAvailable ? <Text style={[styles.unavailable, { color: colors.danger }]}>Unavailable</Text> : null}
      </View>
      <Text style={[styles.price, { color: colors.text }, !item.isAvailable && styles.dimmed]}>{formatPrice(item.price)}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  top: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.sm },
  search: { borderWidth: 1, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, fontSize: 16 },
  list: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xxl, gap: spacing.sm, flexGrow: 1 },
  sectionTitle: {
    fontSize: 13,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xs,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: radius.lg,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    gap: spacing.md,
  },
  rowText: { flex: 1, gap: 2 },
  name: { fontSize: 16, fontWeight: "600" },
  variant: { fontSize: 14 },
  unavailable: { fontSize: 12, fontWeight: "600" },
  price: { fontSize: 18, fontWeight: "700", fontVariant: ["tabular-nums"] },
  dimmed: { opacity: 0.5 },
});
