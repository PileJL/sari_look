import { Pressable, StyleSheet, Text, View } from "react-native";
import { Icon } from "@/components/icon";
import { radius, useColors } from "@/constants/theme";

/**
 * − qty + buttons. At 1, the minus becomes a trash can, since one less removes the item.
 * `raised` makes the pill white, for use on a tinted card.
 */
export function QtyStepper({
  qty,
  label,
  onChange,
  raised,
}: {
  qty: number;
  label: string;
  onChange: (change: number) => void;
  raised?: boolean;
}) {
  const colors = useColors();
  const last = qty === 1;
  return (
    <View style={[styles.stepper, { backgroundColor: raised ? colors.surface : colors.surfaceMuted }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={last ? `Remove ${label}` : `One less ${label}`}
        hitSlop={6}
        onPress={() => onChange(-1)}
        style={({ pressed }) => [styles.step, { opacity: pressed ? 0.5 : 1 }]}
      >
        <Icon name={last ? "trash" : "minus"} size={18} color={last ? colors.danger : colors.text} />
      </Pressable>
      <Text style={[styles.qty, { color: colors.text }]}>{qty}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`One more ${label}`}
        hitSlop={6}
        onPress={() => onChange(1)}
        style={({ pressed }) => [styles.step, { opacity: pressed ? 0.5 : 1 }]}
      >
        <Icon name="add" size={18} color={colors.text} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  stepper: { flexDirection: "row", alignItems: "center", borderRadius: radius.pill },
  step: { width: 34, height: 34, alignItems: "center", justifyContent: "center" },
  qty: { minWidth: 22, textAlign: "center", fontSize: 16, fontWeight: "800", fontVariant: ["tabular-nums"] },
});
