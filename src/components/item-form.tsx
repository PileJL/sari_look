import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import { useRef, useState } from "react";
import { Alert, StyleSheet, Switch, Text, type TextInputInstance, View } from "react-native";
import { Button, type FormNotice, FormBody, Notice, TextField } from "@/components/form";
import { SelectField } from "@/components/select-field";
import { spacing, useColors } from "@/constants/theme";
import { errorMessage } from "@/lib/errors";
import { formatPrice, type Item, itemLabel, useCategories, useDeleteItem, useSaveItem } from "@/lib/store-data";

const NO_CATEGORY = "";

/** Parses "1,250.5" → 1250.5. Returns null when it isn't a valid price. */
function parsePrice(text: string): number | null {
  const cleaned = text.replace(/[,\s₱]/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  return Number(cleaned);
}

export function ItemForm({ item, defaultCategoryId }: { item?: Item; defaultCategoryId?: string }) {
  const colors = useColors();
  const { data: categories = [] } = useCategories();
  const save = useSaveItem(item?.id);
  const remove = useDeleteItem(item?.id ?? "");

  const [name, setName] = useState(item?.name ?? "");
  const [variant, setVariant] = useState(item?.variant ?? "");
  const [price, setPrice] = useState(item ? String(item.price) : "");
  const [categoryId, setCategoryId] = useState(item?.categoryId ?? defaultCategoryId ?? NO_CATEGORY);
  const [isAvailable, setIsAvailable] = useState(item?.isAvailable ?? true);
  const [notice, setNotice] = useState<FormNotice | null>(null);
  const nameInput = useRef<TextInputInstance>(null);

  function setError(text: string) {
    setNotice({ kind: "error", text, id: Date.now() });
  }

  async function handleSave() {
    if (save.isPending) return;
    if (!name.trim()) return setError("Enter the item name.");
    const parsedPrice = parsePrice(price);
    if (parsedPrice === null) return setError("Enter a valid price, like 75 or 12.50.");

    setNotice(null);
    const values = {
      name: name.trim(),
      variant: variant.trim() || null,
      price: parsedPrice,
      categoryId: categoryId === NO_CATEGORY ? null : categoryId,
      isAvailable,
    };
    try {
      await save.mutateAsync(values);
      if (item) return router.back();

      // Adding: stay here so the next item can be typed right away.
      // Category and availability stay as they are, since items are often added a shelf at a time.
      setName("");
      setVariant("");
      setPrice("");
      setNotice({
        kind: "success",
        text: `Added ${itemLabel(values)} · ${formatPrice(values.price)}`,
        id: Date.now(),
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      nameInput.current?.focus();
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
      <Notice notice={notice} />
      <TextField ref={nameInput} label="Item name" value={name} onChangeText={setName} placeholder="Red Horse" autoFocus={!item} />
      <TextField label="Variant (optional)" value={variant} onChangeText={setVariant} placeholder="1L, 500ml, Calamansi…" />
      <TextField
        label="Price (₱)"
        value={price}
        onChangeText={setPrice}
        placeholder="0.00"
        keyboardType="decimal-pad"
      />

      <SelectField
        label="Category"
        value={categoryId}
        onChange={setCategoryId}
        options={[
          ...categories.map((category) => ({ value: category.id, label: category.name })),
          { value: NO_CATEGORY, label: "No category" },
        ]}
      />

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

      <Button title={item ? "Save changes" : "Add item"} onPress={handleSave} loading={save.isPending} />
      {item ? <Button title="Delete item" variant="danger" onPress={handleDelete} loading={remove.isPending} /> : null}
    </FormBody>
  );
}


const styles = StyleSheet.create({
  label: { fontSize: 14, fontWeight: "600" },
  hint: { fontSize: 13 },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  rowText: { flex: 1, gap: 2 },
});
