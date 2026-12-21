import { router } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Button, ErrorText } from "@/components/form";
import { Icon } from "@/components/icon";
import { SortableList } from "@/components/sortable-list";
import { radius, spacing, useColors } from "@/constants/theme";
import { authClient } from "@/lib/auth-client";
import { errorMessage } from "@/lib/errors";
import { signOut, useCategories, useItems, useReorderCategories } from "@/lib/store-data";

/** The store account, the category order, and log out. */
export default function Settings() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { data: session } = authClient.useSession();
  const { data: categories = [] } = useCategories();
  const { data: items = [] } = useItems();
  const reorder = useReorderCategories();
  const [signingOut, setSigningOut] = useState(false);
  // The page stops scrolling while a category is being dragged.
  const [dragging, setDragging] = useState(false);

  const counts = new Map<string, number>();
  for (const item of items) {
    if (item.categoryId) counts.set(item.categoryId, (counts.get(item.categoryId) ?? 0) + 1);
  }

  function saveOrder(ids: string[]) {
    const byId = new Map(categories.map((category) => [category.id, category]));
    reorder.mutate(ids.map((id) => byId.get(id)!).filter(Boolean));
  }

  async function handleSignOut() {
    setSigningOut(true);
    await signOut();
  }

  return (
    <ScrollView scrollEnabled={!dragging} contentContainerStyle={[styles.screen, { paddingBottom: insets.bottom + spacing.xxl }]}>
      <View style={[styles.card, styles.store, { backgroundColor: colors.surface, boxShadow: colors.cardShadow }]}>
        <View style={[styles.avatar, { backgroundColor: colors.primarySoft }]}>
          <Icon name="store" size={28} color={colors.primary} />
        </View>
        <View style={styles.fill}>
          <Text style={[styles.storeName, { color: colors.text }]} numberOfLines={1}>
            {session?.user.name}
          </Text>
          <Text style={[styles.muted, { color: colors.textMuted }]} numberOfLines={1}>
            {session?.user.email}
          </Text>
        </View>
      </View>

      <View style={styles.sectionHeader}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>Categories</Text>
        <Pressable accessibilityRole="button" hitSlop={8} onPress={() => router.push("/categories/new")}>
          <Text style={[styles.link, { color: colors.primary }]}>Add</Text>
        </Pressable>
      </View>
      <Text style={[styles.muted, { color: colors.textMuted }]}>
        Tap a category to rename it. Drag the handle on the right to change the order on the Items page.
      </Text>
      <ErrorText message={reorder.error ? errorMessage(reorder.error) : null} />

      <View style={[styles.card, { backgroundColor: colors.surface, boxShadow: colors.cardShadow }]}>
        {categories.length === 0 ? (
          <Text style={[styles.empty, { color: colors.textMuted }]}>No categories yet.</Text>
        ) : (
          <SortableList
            data={categories}
            onReorder={saveOrder}
            onDragChange={setDragging}
            renderRow={(category) => (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Rename ${category.name}`}
                style={({ pressed }) => [styles.rowMain, { opacity: pressed ? 0.6 : 1 }]}
                onPress={() => router.push({ pathname: "/categories/[id]", params: { id: category.id } })}
              >
                <Text style={[styles.rowName, { color: colors.text }]} numberOfLines={1}>
                  {category.name}
                </Text>
                <Text style={[styles.muted, { color: colors.textMuted }]}>
                  {counts.get(category.id) ?? 0} item{counts.get(category.id) === 1 ? "" : "s"}
                </Text>
              </Pressable>
            )}
          />
        )}
      </View>

      <View style={styles.logout}>
        <Button title="Log out" variant="danger" onPress={handleSignOut} loading={signingOut} />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { padding: spacing.lg, gap: spacing.md },
  fill: { flex: 1 },
  card: { borderRadius: radius.lg, overflow: "hidden" },
  store: { flexDirection: "row", alignItems: "center", gap: spacing.md, padding: spacing.lg },
  avatar: { width: 54, height: 54, borderRadius: 27, alignItems: "center", justifyContent: "center" },
  storeName: { fontSize: 19, fontWeight: "800" },
  muted: { fontSize: 13 },
  sectionHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: spacing.md },
  sectionTitle: { fontSize: 18, fontWeight: "800" },
  link: { fontSize: 15, fontWeight: "700" },
  empty: { padding: spacing.lg, fontSize: 15 },
  rowMain: { flex: 1, justifyContent: "center", paddingHorizontal: spacing.lg, gap: 2 },
  rowName: { fontSize: 16, fontWeight: "700" },
  logout: { marginTop: spacing.xl },
});
