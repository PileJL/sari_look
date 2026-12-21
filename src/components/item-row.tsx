import { router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { radius, spacing, useColors } from "@/constants/theme";
import { formatPrice, type Item, itemLabel } from "@/lib/store-data";

/** One item card with its price. Tap to edit. */
export function ItemRow({ item, detail }: { item: Item; detail?: string }) {
  const colors = useColors();
  const sub = [item.variant, detail].filter(Boolean).join(" · ");
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${itemLabel(item)}, ${formatPrice(item.price)}${item.isAvailable ? "" : ", unavailable"}`}
      accessibilityHint="Opens the item to edit it"
      onPress={() => router.push({ pathname: "/items/[id]", params: { id: item.id } })}
      style={({ pressed }) => [
        styles.row,
        { backgroundColor: colors.surface, boxShadow: colors.cardShadow, opacity: pressed ? 0.7 : 1 },
      ]}
    >
      <View style={[styles.text, !item.isAvailable && styles.dimmed]}>
        <Text style={[styles.name, { color: colors.text }]} numberOfLines={2}>
          {item.name}
        </Text>
        {sub ? (
          <Text style={[styles.sub, { color: colors.textMuted }]} numberOfLines={1}>
            {sub}
          </Text>
        ) : null}
      </View>
      <View style={styles.right}>
        <Text style={[styles.price, { color: colors.text }, !item.isAvailable && styles.dimmed]}>{formatPrice(item.price)}</Text>
        {!item.isAvailable ? (
          <Text style={[styles.badge, { color: colors.danger, backgroundColor: colors.dangerSurface }]}>Unavailable</Text>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: radius.lg,
    paddingVertical: spacing.md + 2,
    paddingHorizontal: spacing.lg,
    gap: spacing.md,
  },
  text: { flex: 1, gap: 2 },
  name: { fontSize: 16, fontWeight: "700" },
  sub: { fontSize: 14 },
  right: { alignItems: "flex-end", gap: 4 },
  price: { fontSize: 19, fontWeight: "800", fontVariant: ["tabular-nums"] },
  badge: {
    fontSize: 11,
    fontWeight: "700",
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    overflow: "hidden",
  },
  dimmed: { opacity: 0.5 },
});
