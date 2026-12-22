import { router, useLocalSearchParams } from "expo-router";
import * as Haptics from "expo-haptics";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { DebtorAvatar } from "@/components/debtor-avatar";
import { Button, errorNotice, type FormNotice, FormBody, Notice, TextField } from "@/components/form";
import { Icon } from "@/components/icon";
import { ItemPicker } from "@/components/item-picker";
import { radius, spacing, useColors } from "@/constants/theme";
import { QtyStepper } from "@/components/qty-stepper";
import { type DebtLine, type EntryInput, lineTotal, sameLine, sameName, toCents, useAddDebt, useDebtors } from "@/lib/debts";
import { errorMessage } from "@/lib/errors";
import { formatPrice, itemLabel } from "@/lib/store-data";

/** Write down what someone took on credit. Opened from a person's page, the person is already set. */
export default function AddDebt() {
  const colors = useColors();
  const { debtorId } = useLocalSearchParams<{ debtorId?: string }>();
  const { data: debtors = [] } = useDebtors();
  const save = useAddDebt();

  const fixed = debtorId ? debtors.find((debtor) => debtor.id === debtorId) : undefined;
  const [name, setName] = useState("");
  const [lines, setLines] = useState<DebtLine[]>([]);
  const [picking, setPicking] = useState(false);
  const [notice, setNotice] = useState<FormNotice | null>(null);

  const setError = (text: string) => setNotice(errorNotice(text));

  const typed = name.trim();
  const existing = !debtorId && typed ? debtors.find((debtor) => sameName(debtor.name, typed)) : undefined;
  const suggestions =
    !debtorId && typed && !existing
      ? debtors.filter((debtor) => debtor.name.toLowerCase().includes(typed.toLowerCase())).slice(0, 4)
      : [];
  const totalCents = lines.reduce((sum, line) => sum + toCents(lineTotal(line)), 0);

  function addLine(entry: Omit<EntryInput, "qty">) {
    Haptics.selectionAsync().catch(() => {});
    setLines((current) => {
      const match = current.find((line) => sameLine(line, entry));
      if (match) return current.map((line) => (line === match ? { ...line, qty: Math.min(line.qty + 1, 999) } : line));
      return [...current, { ...entry, qty: 1, key: `${Date.now()}-${current.length}` }];
    });
  }

  function changeQty(key: string, change: number) {
    setLines((current) =>
      current.flatMap((line) => {
        if (line.key !== key) return [line];
        const qty = Math.min(line.qty + change, 999);
        return qty > 0 ? [{ ...line, qty }] : [];
      }),
    );
  }

  async function handleSave() {
    if (save.isPending) return;
    if (!debtorId && !typed) return setError("Enter the person's name.");
    if (lines.length === 0) return setError("Add at least one item.");
    setNotice(null);
    try {
      await save.mutateAsync({
        debtorId: debtorId ?? existing?.id,
        name: debtorId || existing ? undefined : typed,
        entries: lines.map(({ itemName, variant, unitPrice, qty }) => ({ itemName, variant, unitPrice, qty })),
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      router.back();
    } catch (saveError) {
      // Keep the list so nothing has to be picked again.
      setError(errorMessage(saveError));
    }
  }

  return (
    <FormBody>
      <Notice notice={notice} />

      {debtorId ? (
        <View style={[styles.person, { backgroundColor: colors.surface, boxShadow: colors.cardShadow }]}>
          <DebtorAvatar name={fixed?.name ?? "?"} />
          <View style={styles.fill}>
            <Text style={[styles.personName, { color: colors.text }]} numberOfLines={1}>
              {fixed?.name ?? "…"}
            </Text>
            {fixed ? (
              <Text style={[styles.muted, { color: colors.textMuted }]}>
                {fixed.balance > 0 ? `Owes ${formatPrice(fixed.balance)}` : "Paid up"}
              </Text>
            ) : null}
          </View>
        </View>
      ) : (
        <View style={styles.nameBlock}>
          <TextField
            label="Name"
            value={name}
            onChangeText={setName}
            placeholder="Aling Nena"
            autoCapitalize="words"
            autoCorrect={false}
            autoFocus
          />
          {existing ? (
            <Text style={[styles.hintLine, { color: colors.primary }]}>
              {`Adding to ${existing.name}'s list · ${existing.balance > 0 ? `owes ${formatPrice(existing.balance)}` : "paid up"}`}
            </Text>
          ) : typed ? (
            <Text style={[styles.hintLine, { color: colors.textMuted }]}>New person, will be added to the list</Text>
          ) : null}
          {suggestions.length > 0 ? (
            <View style={styles.chips}>
              {suggestions.map((debtor) => (
                <Pressable
                  key={debtor.id}
                  accessibilityRole="button"
                  accessibilityLabel={`Use ${debtor.name}`}
                  onPress={() => setName(debtor.name)}
                  style={({ pressed }) => [styles.chip, { backgroundColor: colors.primarySoft, opacity: pressed ? 0.7 : 1 }]}
                >
                  <Icon name="person" size={14} color={colors.primary} />
                  <Text style={[styles.chipText, { color: colors.primary }]}>{debtor.name}</Text>
                </Pressable>
              ))}
            </View>
          ) : null}
        </View>
      )}

      <View style={styles.sectionHeader}>
        <Text style={[styles.label, { color: colors.text }]}>Items</Text>
        {lines.length > 0 ? (
          <Text style={[styles.muted, { color: colors.textMuted }]}>
            {lines.length} item{lines.length === 1 ? "" : "s"}
          </Text>
        ) : null}
      </View>

      {lines.map((line) => (
        <View key={line.key} style={[styles.line, { backgroundColor: colors.surface, boxShadow: colors.cardShadow }]}>
          <View style={styles.fill}>
            <Text style={[styles.lineName, { color: colors.text }]} numberOfLines={2}>
              {itemLabel({ name: line.itemName, variant: line.variant })}
            </Text>
            <Text style={[styles.muted, { color: colors.textMuted }]}>{formatPrice(line.unitPrice)} each</Text>
          </View>
          <QtyStepper qty={line.qty} label={line.itemName} onChange={(change) => changeQty(line.key, change)} />
          <Text style={[styles.lineTotal, { color: colors.text }]}>{formatPrice(lineTotal(line))}</Text>
        </View>
      ))}

      <Pressable
        accessibilityRole="button"
        onPress={() => setPicking(true)}
        style={({ pressed }) => [styles.addItems, { borderColor: colors.primary, opacity: pressed ? 0.6 : 1 }]}
      >
        <Icon name="add" size={20} color={colors.primary} />
        <Text style={[styles.addItemsText, { color: colors.primary }]}>{lines.length ? "Add more items" : "Add items"}</Text>
      </Pressable>

      <View style={[styles.total, { backgroundColor: colors.primarySoft }]}>
        <Text style={[styles.totalLabel, { color: colors.primary }]}>Total</Text>
        <Text style={[styles.totalAmount, { color: colors.primary }]}>{formatPrice(totalCents / 100)}</Text>
      </View>

      <Button title="Save utang" onPress={handleSave} loading={save.isPending} />

      <ItemPicker visible={picking} onClose={() => setPicking(false)} lines={lines} onPick={addLine} onChangeQty={changeQty} />
    </FormBody>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  muted: { fontSize: 13 },
  label: { fontSize: 14, fontWeight: "600" },

  person: { flexDirection: "row", alignItems: "center", gap: spacing.md, borderRadius: radius.lg, padding: spacing.md },
  personName: { fontSize: 17, fontWeight: "800" },

  nameBlock: { gap: spacing.sm },
  hintLine: { fontSize: 13, fontWeight: "600" },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  chipText: { fontSize: 14, fontWeight: "700" },

  sectionHeader: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", marginBottom: -spacing.sm },
  line: { flexDirection: "row", alignItems: "center", gap: spacing.md, borderRadius: radius.lg, padding: spacing.md },
  lineName: { fontSize: 16, fontWeight: "700" },
  lineTotal: { minWidth: 64, textAlign: "right", fontSize: 16, fontWeight: "800", fontVariant: ["tabular-nums"] },

  addItems: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    minHeight: 52,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderStyle: "dashed",
  },
  addItemsText: { fontSize: 15, fontWeight: "700" },

  total: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  totalLabel: { fontSize: 16, fontWeight: "700" },
  totalAmount: { fontSize: 22, fontWeight: "800", fontVariant: ["tabular-nums"] },
});
