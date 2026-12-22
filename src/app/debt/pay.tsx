import { router, useLocalSearchParams } from "expo-router";
import * as Haptics from "expo-haptics";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { DebtorAvatar } from "@/components/debtor-avatar";
import { Button, errorNotice, type FormNotice, FormBody, Notice, TextField } from "@/components/form";
import { parseAmount } from "@/components/item-picker";
import { Message } from "@/components/message";
import { radius, spacing, useColors } from "@/constants/theme";
import { toCents, useAddPayment, useDebtors } from "@/lib/debts";
import { errorMessage } from "@/lib/errors";
import { formatPrice } from "@/lib/store-data";

const QUICK_AMOUNTS = [20, 50, 100, 200, 500];

/** Record money paid back. It can't be more than what's still owed. */
export default function Pay() {
  const colors = useColors();
  const { debtorId = "" } = useLocalSearchParams<{ debtorId: string }>();
  const debtors = useDebtors();
  const pay = useAddPayment(debtorId);
  const [amount, setAmount] = useState("");
  const [notice, setNotice] = useState<FormNotice | null>(null);

  const setError = (text: string) => setNotice(errorNotice(text));

  const debtor = debtors.data?.find((candidate) => candidate.id === debtorId);
  if (!debtor) {
    return debtors.isLoading ? <Message loading /> : <Message title="Person not found" text="They may have been deleted on another phone." />;
  }

  const balanceCents = toCents(debtor.balance);
  const parsed = parseAmount(amount);
  const remainingCents = parsed === null ? null : balanceCents - toCents(parsed);
  const quick = QUICK_AMOUNTS.filter((value) => value * 100 < balanceCents);

  async function handleSave() {
    if (pay.isPending || !debtor) return;
    if (parsed === null || parsed <= 0) return setError("Enter the amount paid, like 100.");
    if (toCents(parsed) > balanceCents) {
      return setError(`That's more than the ${formatPrice(debtor.balance)} owed.`);
    }
    setNotice(null);
    try {
      await pay.mutateAsync(parsed);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      router.back();
    } catch (saveError) {
      setError(errorMessage(saveError));
    }
  }

  return (
    <FormBody>
      <Notice notice={notice} />

      <View style={[styles.person, { backgroundColor: colors.surface, boxShadow: colors.cardShadow }]}>
        <DebtorAvatar name={debtor.name} />
        <View style={styles.fill}>
          <Text style={[styles.personName, { color: colors.text }]} numberOfLines={1}>
            {debtor.name}
          </Text>
          <Text style={[styles.muted, { color: colors.textMuted }]}>Utang</Text>
        </View>
        <Text style={[styles.balance, { color: colors.text }]}>{formatPrice(debtor.balance)}</Text>
      </View>

      <TextField
        label="Amount paid (₱)"
        value={amount}
        onChangeText={setAmount}
        placeholder="0.00"
        keyboardType="decimal-pad"
        autoFocus
      />

      <View style={styles.chips}>
        <Chip label={`Full ${formatPrice(debtor.balance)}`} strong onPress={() => setAmount(String(debtor.balance))} />
        {quick.map((value) => (
          <Chip key={value} label={formatPrice(value)} onPress={() => setAmount(String(value))} />
        ))}
      </View>

      {remainingCents !== null && remainingCents >= 0 && parsed! > 0 ? (
        <Text style={[styles.remaining, { color: remainingCents === 0 ? colors.success : colors.textMuted }]}>
          {remainingCents === 0 ? "This pays everything." : `Still owes ${formatPrice(remainingCents / 100)} after this.`}
        </Text>
      ) : remainingCents !== null && remainingCents < 0 ? (
        <Text style={[styles.remaining, { color: colors.danger }]}>{`That's more than the ${formatPrice(debtor.balance)} owed.`}</Text>
      ) : null}

      <Button title="Save payment" onPress={handleSave} loading={pay.isPending} />
    </FormBody>
  );
}

function Chip({ label, strong, onPress }: { label: string; strong?: boolean; onPress: () => void }) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        { backgroundColor: strong ? colors.primary : colors.primarySoft, opacity: pressed ? 0.7 : 1 },
      ]}
    >
      <Text style={[styles.chipText, { color: strong ? colors.primaryText : colors.primary }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  muted: { fontSize: 13 },
  person: { flexDirection: "row", alignItems: "center", gap: spacing.md, borderRadius: radius.lg, padding: spacing.md },
  personName: { fontSize: 17, fontWeight: "800" },
  balance: { fontSize: 20, fontWeight: "800", fontVariant: ["tabular-nums"] },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, marginTop: -spacing.xs },
  chip: { borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  chipText: { fontSize: 14, fontWeight: "700", fontVariant: ["tabular-nums"] },
  remaining: { fontSize: 14, fontWeight: "600" },
});
