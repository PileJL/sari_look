import { router, Stack } from "expo-router";
import { useState } from "react";
import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { Button, ErrorText } from "@/components/form";
import { HeaderButton } from "@/components/header-button";
import { Message } from "@/components/message";
import { radius, spacing, useColors } from "@/constants/theme";
import { authClient } from "@/lib/auth-client";
import { errorMessage } from "@/lib/errors";
import { type Category, signOut, useCategories, useItems, useReorderCategories } from "@/lib/store-data";

export default function Categories() {
  const colors = useColors();
  const { data: session } = authClient.useSession();
  const { data: categories, isLoading, error, refetch, isRefetching } = useCategories();
  const { data: items = [] } = useItems();
  const reorder = useReorderCategories();
  const [signingOut, setSigningOut] = useState(false);

  const counts = new Map<string, number>();
  for (const item of items) {
    if (item.categoryId) counts.set(item.categoryId, (counts.get(item.categoryId) ?? 0) + 1);
  }

  function move(index: number, by: -1 | 1) {
    if (!categories || reorder.isPending) return;
    const next = [...categories];
    const [moved] = next.splice(index, 1);
    next.splice(index + by, 0, moved!);
    reorder.mutate(next);
  }

  async function handleSignOut() {
    setSigningOut(true);
    await signOut();
  }

  const header = <Stack.Screen options={{ headerRight: () => <HeaderButton title="Add" onPress={() => router.push("/categories/new")} /> }} />;

  if (!categories) {
    return (
      <>
        {header}
        {isLoading ? (
          <Message loading />
        ) : (
          <Message title="Couldn't load categories" text={errorMessage(error)} actionTitle="Try again" onAction={() => refetch()} />
        )}
      </>
    );
  }

  return (
    <>
      {header}
      <FlatList
        data={categories}
        keyExtractor={(category) => category.id}
        contentContainerStyle={styles.list}
        refreshing={isRefetching}
        onRefresh={refetch}
        ListHeaderComponent={
          <>
            <Text style={[styles.hint, { color: colors.textMuted }]}>
              Tap a category to rename it. Use the arrows to change the order on the price list.
            </Text>
            <ErrorText message={reorder.error ? errorMessage(reorder.error) : null} />
          </>
        }
        ListEmptyComponent={
          <Message
            title="No categories yet"
            text="Categories group your items, like Drinks, Snacks or Yelo."
            actionTitle="Add a category"
            onAction={() => router.push("/categories/new")}
          />
        }
        renderItem={({ item: category, index }) => (
          <CategoryRow
            category={category}
            count={counts.get(category.id) ?? 0}
            canMoveUp={index > 0}
            canMoveDown={index < categories.length - 1}
            onMoveUp={() => move(index, -1)}
            onMoveDown={() => move(index, 1)}
          />
        )}
        ListFooterComponent={
          <View style={[styles.account, { borderColor: colors.border }]}>
            <Text style={[styles.accountText, { color: colors.textMuted }]}>
              Logged in as {session?.user.name} ({session?.user.email})
            </Text>
            <Button title="Log out" variant="danger" onPress={handleSignOut} loading={signingOut} />
          </View>
        }
      />
    </>
  );
}

function CategoryRow({
  category,
  count,
  canMoveUp,
  canMoveDown,
  onMoveUp,
  onMoveDown,
}: {
  category: Category;
  count: number;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onMoveUp: () => void;
  onMoveDown: () => void;
}) {
  const colors = useColors();
  return (
    <View style={[styles.row, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Rename ${category.name}`}
        style={({ pressed }) => [styles.rowMain, { opacity: pressed ? 0.6 : 1 }]}
        onPress={() => router.push({ pathname: "/categories/[id]", params: { id: category.id } })}
      >
        <Text style={[styles.name, { color: colors.text }]}>{category.name}</Text>
        <Text style={[styles.count, { color: colors.textMuted }]}>
          {count} item{count === 1 ? "" : "s"}
        </Text>
      </Pressable>
      <Arrow label="Move up" symbol="▲" disabled={!canMoveUp} onPress={onMoveUp} />
      <Arrow label="Move down" symbol="▼" disabled={!canMoveDown} onPress={onMoveDown} />
    </View>
  );
}

function Arrow({ label, symbol, disabled, onPress }: { label: string; symbol: string; disabled: boolean; onPress: () => void }) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      hitSlop={4}
      style={({ pressed }) => [styles.arrow, { opacity: disabled ? 0.25 : pressed ? 0.5 : 1 }]}
    >
      <Text style={{ color: colors.primary, fontSize: 16 }}>{symbol}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  list: { padding: spacing.lg, gap: spacing.sm, flexGrow: 1 },
  hint: { fontSize: 13, marginBottom: spacing.sm },
  row: { flexDirection: "row", alignItems: "center", borderWidth: 1, borderRadius: radius.lg, paddingRight: spacing.xs },
  rowMain: { flex: 1, paddingVertical: spacing.md, paddingHorizontal: spacing.lg, gap: 2 },
  name: { fontSize: 16, fontWeight: "600" },
  count: { fontSize: 13 },
  arrow: { width: 40, height: 44, alignItems: "center", justifyContent: "center" },
  account: { marginTop: spacing.xxl, paddingTop: spacing.lg, borderTopWidth: StyleSheet.hairlineWidth, gap: spacing.sm },
  accountText: { fontSize: 13, textAlign: "center" },
});
