import { useMemo, useState } from "react";
import { FlatList, KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Icon } from "@/components/icon";
import { QtyStepper } from "@/components/qty-stepper";
import { SearchField } from "@/components/search-field";
import { radius, spacing, useColors, useTint } from "@/constants/theme";
import { inCategory, NO_CATEGORY_ID, searchItems, sortByName } from "@/lib/categories";
import { type DebtLine, type EntryInput, lineTotal, sameLine, toCents } from "@/lib/debts";
import { formatPrice, type Item, itemLabel, useCategories, useItems } from "@/lib/store-data";

/** Parses "1,250.5" → 1250.5. Returns null when it isn't a valid price. */
export function parseAmount(text: string): number | null {
  const cleaned = text.replace(/[,\s₱]/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  return Number(cleaned);
}

type Row =
  | { kind: "category"; key: string; id: string; name: string; index: number; count: number; picked: number; open: boolean }
  | { kind: "item"; key: string; item: Item };

const asEntry = (item: Item): Omit<EntryInput, "qty"> => ({ itemName: item.name, variant: item.variant, unitPrice: item.price });

/**
 * Full-screen picker for the items someone took. From the top: a form for items not on the
 * price list, what's been added so far (with − and +), then the price list by category.
 * It stays open so several items can be added in a row.
 */
export function ItemPicker({
  visible,
  onClose,
  lines,
  onPick,
  onChangeQty,
}: {
  visible: boolean;
  onClose: () => void;
  lines: DebtLine[];
  onPick: (entry: Omit<EntryInput, "qty">) => void;
  onChangeQty: (key: string, change: number) => void;
}) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { data: items = [] } = useItems();
  const { data: categories = [] } = useCategories();
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState<Set<string>>(new Set());

  const searching = search.trim().length > 0;
  const lineFor = (item: Item) => lines.find((line) => sameLine(line, asEntry(item)));

  const rows = useMemo<Row[]>(() => {
    if (searching) return searchItems(items, search).map((item) => ({ kind: "item", key: item.id, item }));

    const groups = [
      ...categories.map((category) => ({ id: category.id, name: category.name })),
      { id: NO_CATEGORY_ID, name: "No category" },
    ];
    const list: Row[] = [];
    groups.forEach((group, index) => {
      const inGroup = sortByName(items.filter((item) => inCategory(item, group.id, categories)));
      if (inGroup.length === 0) return;
      const picked = inGroup.reduce(
        (sum, item) => sum + (lines.find((line) => sameLine(line, asEntry(item)))?.qty ?? 0),
        0,
      );
      const isOpen = open.has(group.id);
      list.push({ kind: "category", key: `c-${group.id}`, id: group.id, name: group.name, index, count: inGroup.length, picked, open: isOpen });
      if (isOpen) list.push(...inGroup.map((item): Row => ({ kind: "item", key: item.id, item })));
    });
    return list;
  }, [items, categories, lines, open, search, searching]);

  function toggle(id: string) {
    setOpen((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function close() {
    setSearch("");
    onClose();
  }

  const totalCents = lines.reduce((sum, line) => sum + toCents(lineTotal(line)), 0);

  const header = (
    <View style={styles.headerBlock}>
      <CustomItemForm onAdd={onPick} />

      {lines.length > 0 ? (
        // The tinted card is the focus of the page: what's going on this utang.
        <View style={[styles.added, { backgroundColor: colors.primarySoft, borderColor: colors.primary + "40" }]}>
          <View style={styles.addedTop}>
            <View style={[styles.addedBadge, { backgroundColor: colors.primary }]}>
              <Icon name="check" size={14} color={colors.primaryText} />
            </View>
            <Text style={[styles.blockTitle, styles.fill, { color: colors.text }]}>
              Added <Text style={[styles.addedCount, { color: colors.textMuted }]}>· {lines.length}</Text>
            </Text>
            <Text style={[styles.addedTotal, { color: colors.primary }]}>{formatPrice(totalCents / 100)}</Text>
          </View>
          {lines.map((line) => (
            // New lines slide in, so it's clear the item went on the list.
            <Animated.View
              key={line.key}
              entering={FadeInDown.duration(220)}
              style={[styles.addedRow, { borderTopColor: colors.primary + "26" }]}
            >
              <View style={styles.fill}>
                <Text style={[styles.addedName, { color: colors.text }]} numberOfLines={1}>
                  {itemLabel({ name: line.itemName, variant: line.variant })}
                </Text>
                <Text style={[styles.muted, { color: colors.textMuted }]}>
                  {formatPrice(line.unitPrice)} each · {formatPrice(lineTotal(line))}
                </Text>
              </View>
              <QtyStepper qty={line.qty} label={line.itemName} onChange={(change) => onChangeQty(line.key, change)} raised />
            </Animated.View>
          ))}
        </View>
      ) : null}

      <SearchField value={search} onChangeText={setSearch} placeholder="Search the price list" />
    </View>
  );

  return (
    <Modal visible={visible} animationType="slide" statusBarTranslucent navigationBarTranslucent onRequestClose={close}>
      <KeyboardAvoidingView
        style={[styles.screen, { backgroundColor: colors.background, paddingTop: insets.top + spacing.sm }]}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <View style={styles.top}>
          <Text style={[styles.title, { color: colors.text }]}>Add items</Text>
          <Pressable accessibilityRole="button" onPress={close} hitSlop={12} style={({ pressed }) => ({ opacity: pressed ? 0.5 : 1 })}>
            <Text style={[styles.done, { color: colors.primary }]}>Done</Text>
          </Pressable>
        </View>

        <FlatList
          data={rows}
          keyExtractor={(row) => row.key}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + spacing.xl }]}
          ListHeaderComponent={header}
          renderItem={({ item: row }) =>
            row.kind === "category" ? (
              <CategoryHeader row={row} onPress={() => toggle(row.id)} />
            ) : (
              <ItemRow
                item={row.item}
                qty={lineFor(row.item)?.qty ?? 0}
                indented={!searching}
                onAdd={() => onPick(asEntry(row.item))}
                onChange={(change) => {
                  const line = lineFor(row.item);
                  if (line) onChangeQty(line.key, change);
                }}
              />
            )
          }
          ListEmptyComponent={
            <Text style={[styles.empty, { color: colors.textMuted }]}>
              {searching ? `"${search}" isn't on the price list. Add it with the form above.` : "Your price list is empty."}
            </Text>
          }
        />
      </KeyboardAvoidingView>
    </Modal>
  );
}

/** Name and price on one row, for things like "Load" that aren't on the price list. */
function CustomItemForm({ onAdd }: { onAdd: (entry: Omit<EntryInput, "qty">) => void }) {
  const colors = useColors();
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [error, setError] = useState<string | null>(null);

  function add() {
    const trimmed = name.trim();
    if (!trimmed) return setError("Enter what they took.");
    const parsed = parseAmount(price);
    if (parsed === null) return setError("Enter a valid price, like 50 or 12.50.");
    onAdd({ itemName: trimmed, variant: null, unitPrice: parsed });
    setName("");
    setPrice("");
    setError(null);
  }

  const input = [styles.input, { color: colors.text, backgroundColor: colors.background, borderColor: colors.border }];
  return (
    <View style={[styles.custom, { backgroundColor: colors.surface, boxShadow: colors.cardShadow }]}>
      <Text style={[styles.blockTitle, { color: colors.text }]}>Not on the list?</Text>
      <View style={styles.customRow}>
        <TextInput
          value={name}
          onChangeText={setName}
          placeholder="Load, Ice candy…"
          placeholderTextColor={colors.textMuted}
          accessibilityLabel="What they took"
          style={[input, styles.customName]}
        />
        <TextInput
          value={price}
          onChangeText={setPrice}
          placeholder="₱0.00"
          placeholderTextColor={colors.textMuted}
          accessibilityLabel="Price"
          keyboardType="decimal-pad"
          style={[input, styles.customPrice]}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Add this item"
          onPress={add}
          style={({ pressed }) => [styles.customAdd, { backgroundImage: colors.gradient, opacity: pressed ? 0.8 : 1 }]}
        >
          <Icon name="add" size={22} color="#FFFFFF" />
        </Pressable>
      </View>
      {error ? <Text style={[styles.error, { color: colors.danger }]}>{error}</Text> : null}
    </View>
  );
}

function CategoryHeader({ row, onPress }: { row: Extract<Row, { kind: "category" }>; onPress: () => void }) {
  const colors = useColors();
  const tint = useTint(row.index);
  const none = row.id === NO_CATEGORY_ID;
  const soft = none ? colors.surfaceMuted : tint.soft;
  const strong = none ? colors.textMuted : tint.strong;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ expanded: row.open }}
      accessibilityLabel={`${row.name}, ${row.count} items${row.picked ? `, ${row.picked} added` : ""}`}
      onPress={onPress}
      style={({ pressed }) => [styles.category, { backgroundColor: colors.surface, boxShadow: colors.cardShadow, opacity: pressed ? 0.7 : 1 }]}
    >
      <View style={[styles.categoryIcon, { backgroundColor: soft }]}>
        <Icon name={none ? "folder" : "tag"} size={18} color={strong} />
      </View>
      <View style={styles.fill}>
        <Text style={[styles.categoryName, { color: colors.text }]} numberOfLines={1}>
          {row.name}
        </Text>
        <Text style={[styles.muted, { color: colors.textMuted }]}>
          {row.count} item{row.count === 1 ? "" : "s"}
        </Text>
      </View>
      {row.picked ? (
        <View style={[styles.badge, { backgroundColor: colors.primary }]}>
          <Text style={styles.badgeText}>{row.picked} added</Text>
        </View>
      ) : null}
      <Icon name={row.open ? "expand" : "chevron"} size={18} color={colors.textMuted} />
    </Pressable>
  );
}

function ItemRow({
  item,
  qty,
  indented,
  onAdd,
  onChange,
}: {
  item: Item;
  qty: number;
  indented: boolean;
  onAdd: () => void;
  onChange: (change: number) => void;
}) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Add ${itemLabel(item)}, ${formatPrice(item.price)}${qty ? `, ${qty} added` : ""}`}
      onPress={onAdd}
      style={({ pressed }) => [
        styles.row,
        indented && styles.indented,
        {
          backgroundColor: colors.surface,
          borderColor: qty ? colors.primary : "transparent",
          opacity: pressed ? 0.7 : 1,
        },
      ]}
    >
      <View style={styles.fill}>
        <Text style={[styles.name, { color: colors.text }]} numberOfLines={2}>
          {itemLabel(item)}
        </Text>
        <Text style={[styles.muted, { color: item.isAvailable ? colors.textMuted : colors.danger }]}>
          {formatPrice(item.price)}
          {item.isAvailable ? "" : " · Unavailable"}
        </Text>
      </View>
      {qty ? (
        <QtyStepper qty={qty} label={item.name} onChange={onChange} />
      ) : (
        <View style={[styles.plus, { backgroundColor: colors.primarySoft }]}>
          <Icon name="add" size={18} color={colors.primary} />
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  muted: { fontSize: 13, fontVariant: ["tabular-nums"] },
  screen: { flex: 1, paddingHorizontal: spacing.lg, gap: spacing.sm },
  top: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: spacing.xs },
  title: { fontSize: 22, fontWeight: "800" },
  done: { fontSize: 17, fontWeight: "700" },
  list: { gap: spacing.sm, paddingTop: spacing.xs },
  headerBlock: { gap: spacing.md, marginBottom: spacing.xs },
  blockTitle: { fontSize: 16, fontWeight: "800" },

  custom: { borderRadius: radius.lg, padding: spacing.lg, gap: spacing.sm },
  customRow: { flexDirection: "row", gap: spacing.sm },
  input: { borderWidth: 1, borderRadius: radius.md, paddingHorizontal: spacing.md, minHeight: 48, fontSize: 16 },
  customName: { flex: 1 },
  customPrice: { width: 92 },
  customAdd: { width: 48, height: 48, borderRadius: radius.md, alignItems: "center", justifyContent: "center" },
  error: { fontSize: 14, fontWeight: "600" },

  added: { borderRadius: radius.lg, borderWidth: 1.5, paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  addedTop: { flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingBottom: spacing.sm },
  addedBadge: { width: 24, height: 24, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  addedCount: { fontWeight: "600" },
  addedTotal: { fontSize: 17, fontWeight: "800", fontVariant: ["tabular-nums"] },
  addedRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingVertical: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  addedName: { fontSize: 15, fontWeight: "700" },


  category: { flexDirection: "row", alignItems: "center", gap: spacing.md, borderRadius: radius.lg, padding: spacing.md },
  categoryIcon: { width: 38, height: 38, borderRadius: radius.sm, alignItems: "center", justifyContent: "center" },
  categoryName: { fontSize: 16, fontWeight: "800" },
  badge: { borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 3 },
  badgeText: { color: "#FFFFFF", fontSize: 12, fontWeight: "800" },

  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    borderRadius: radius.md,
    borderWidth: 2,
    paddingVertical: spacing.sm + 2,
    paddingHorizontal: spacing.md,
  },
  indented: { marginLeft: spacing.lg },
  name: { fontSize: 15, fontWeight: "700" },
  plus: { width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center" },
  empty: { textAlign: "center", fontSize: 15, paddingVertical: spacing.lg },
});
