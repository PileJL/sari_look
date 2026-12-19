import { router } from "expo-router";
import { useState } from "react";
import { Alert, Pressable, StyleSheet, Switch, Text, View } from "react-native";
import { Button, ErrorText, FormBody, TextField } from "@/components/form";
import { radius, spacing, useColors } from "@/constants/theme";
import { errorMessage } from "@/lib/errors";
import { type Item, itemLabel, useCategories, useDeleteItem, useSaveItem } from "@/lib/store-data";

const NO_CATEGORY = "";

/** Parses "1,250.5" → 1250.5. Returns null when it isn't a valid price. */
function parsePrice(text: string): number | null {
  const cleaned = text.replace(/[,\s₱]/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  return Number(cleaned);
}

export function ItemForm({ item }: { item?: Item }) {
  const colors = useColors();
  const { data: categories = [] } = useCategories();
  const save = useSaveItem(item?.id);
  const remove = useDeleteItem(item?.id ?? "");

  const [name, setName] = useState(item?.name ?? "");
  const [variant, setVariant] = useState(item?.variant ?? "");
  const [price, setPrice] = useState(item ? String(item.price) : "");
  const [categoryId, setCategoryId] = useState(item?.categoryId ?? NO_CATEGORY);
  const [isAvailable, setIsAvailable] = useState(item?.isAvailable ?? true);
  const [error, setError] = useState<string | null>(null);

  async function handleSave() {
    if (save.isPending) return;
    if (!name.trim()) return setError("Enter the item name.");
    const parsedPrice = parsePrice(price);
    if (parsedPrice === null) return setError("Enter a valid price, like 75 or 12.50.");

    setError(null);
    try {
      await save.mutateAsync({
        name,
        variant: variant.trim() || null,
        price: parsedPrice,
        categoryId: categoryId === NO_CATEGORY ? null : categoryId,
        isAvailable,
      });
      router.back();
    } catch (saveError) {
      // Keep everything typed so the user can fix it and try again.
      setError(errorMessage(saveError));
    }
  }

  function handleDelete() {
    if (!item) return;
    Alert.alert("Delete item?", `${itemLabel(item)} will be removed from the list.`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          try {
            await remove.mutateAsync();
            router.back();
          } catch (deleteError) {
            setError(errorMessage(deleteError));
          }
        },
      },
    ]);
  }

  return (
    <FormBody>
      <TextField label="Item name" value={name} onChangeText={setName} placeholder="Red Horse" autoFocus={!item} />
      <TextField label="Variant (optional)" value={variant} onChangeText={setVariant} placeholder="1L, 500ml, Calamansi…" />
      <TextField
        label="Price (₱)"
        value={price}
        onChangeText={setPrice}
        placeholder="0.00"
        keyboardType="decimal-pad"
      />

      <View style={styles.field}>
        <Text style={[styles.label, { color: colors.text }]}>Category</Text>
        <View style={styles.chips} accessibilityRole="radiogroup">
          {[{ id: NO_CATEGORY, name: "No category" }, ...categories].map((category) => (
            <Chip
              key={category.id}
              label={category.name}
              selected={categoryId === category.id}
              onPress={() => setCategoryId(category.id)}
            />
          ))}
        </View>
      </View>

      <View style={styles.row}>
        <View style={styles.rowText}>
          <Text style={[styles.label, { color: colors.text }]}>Available</Text>
          <Text style={[styles.hint, { color: colors.textMuted }]}>Turn off for items not for sale right now.</Text>
        </View>
        <Switch
          value={isAvailable}
          onValueChange={setIsAvailable}
          accessibilityLabel="Available"
          trackColor={{ true: colors.primary, false: colors.border }}
          thumbColor={colors.surface}
        />
      </View>

      <ErrorText message={error} />
      <Button title={item ? "Save changes" : "Add item"} onPress={handleSave} loading={save.isPending} />
      {item ? <Button title="Delete item" variant="danger" onPress={handleDelete} loading={remove.isPending} /> : null}
    </FormBody>
  );
}

function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        {
          backgroundColor: selected ? colors.primary : colors.surface,
          borderColor: selected ? colors.primary : colors.border,
          opacity: pressed ? 0.7 : 1,
        },
      ]}
    >
      <Text style={[styles.chipText, { color: selected ? colors.primaryText : colors.text }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  field: { gap: spacing.sm },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  chip: { borderWidth: 1, borderRadius: radius.lg, paddingVertical: spacing.sm, paddingHorizontal: spacing.md },
  chipText: { fontSize: 15, fontWeight: "600" },
  label: { fontSize: 14, fontWeight: "600" },
  hint: { fontSize: 13 },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  rowText: { flex: 1, gap: 2 },
});
