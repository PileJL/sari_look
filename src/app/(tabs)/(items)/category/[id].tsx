import { router, Stack, useLocalSearchParams } from "expo-router";
import { useMemo } from "react";
import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { Icon } from "@/components/icon";
import { ItemRow } from "@/components/item-row";
import { Message } from "@/components/message";
import { useTabBarSpace } from "@/components/tab-bar";
import { radius, spacing, useColors } from "@/constants/theme";
import { inCategory, NO_CATEGORY_ID, sortByName } from "@/lib/categories";
import { useCategories, useItems } from "@/lib/store-data";

export default function CategoryItems() {
  const colors = useColors();
  const bottomSpace = useTabBarSpace();
  const { id } = useLocalSearchParams<{ id: string }>();
  const items = useItems();
  const categories = useCategories();

  const none = id === NO_CATEGORY_ID;
  const category = categories.data?.find((candidate) => candidate.id === id);
  const name = none ? "No category" : category?.name;

  const list = useMemo(
    () => sortByName((items.data ?? []).filter((item) => inCategory(item, id, categories.data ?? []))),
    [items.data, categories.data, id],
  );

  const header = (
    <Stack.Screen
      options={{
        title: name ?? "",
        headerRight: category
          ? () => (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Rename or delete ${category.name}`}
                hitSlop={8}
                onPress={() => router.push({ pathname: "/categories/[id]", params: { id: category.id } })}
                style={({ pressed }) => [styles.headerButton, { backgroundColor: colors.surface, opacity: pressed ? 0.6 : 1 }]}
              >
                <Icon name="edit" size={18} color={colors.text} />
              </Pressable>
            )
          : undefined,
      }}
    />
  );

  if (!none && !category) {
    return (
      <>
        {header}
        {categories.isLoading ? <Message loading /> : <Message title="Category not found" text="It may have been deleted on another phone." />}
      </>
    );
  }

  const addItem = () =>
    router.push({ pathname: "/items/new", params: none ? {} : { categoryId: id } });

  return (
    <>
      {header}
      <FlatList
        data={list}
        keyExtractor={(item) => item.id}
        contentContainerStyle={[styles.list, { paddingBottom: bottomSpace }]}
        refreshing={items.isRefetching}
        onRefresh={() => void items.refetch()}
        ListHeaderComponent={
          list.length > 0 ? (
            <View style={styles.top}>
              <Text style={[styles.count, { color: colors.textMuted }]}>
                {list.length} item{list.length === 1 ? "" : "s"}
              </Text>
              <Pressable
                accessibilityRole="button"
                onPress={addItem}
                style={({ pressed }) => [styles.add, { backgroundColor: colors.primarySoft, opacity: pressed ? 0.7 : 1 }]}
              >
                <Icon name="add" size={18} color={colors.primary} />
                <Text style={[styles.addText, { color: colors.primary }]}>Add item</Text>
              </Pressable>
            </View>
          ) : undefined
        }
        renderItem={({ item }) => <ItemRow item={item} />}
        ListEmptyComponent={
          <Message
            title={none ? "Every item has a category" : `No items in ${name} yet`}
            text={none ? undefined : "Add the items you sell in this category."}
            actionTitle={none ? undefined : "Add an item"}
            onAction={none ? undefined : addItem}
          />
        }
      />
    </>
  );
}

const styles = StyleSheet.create({
  list: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, gap: spacing.sm, flexGrow: 1 },
  top: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: spacing.xs },
  count: { fontSize: 14, fontWeight: "600" },
  add: { flexDirection: "row", alignItems: "center", gap: 4, borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  addText: { fontSize: 14, fontWeight: "700" },
  headerButton: { width: 38, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center" },
});
