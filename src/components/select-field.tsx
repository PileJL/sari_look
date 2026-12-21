import { useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Icon } from "@/components/icon";
import { radius, spacing, useColors } from "@/constants/theme";

export type SelectOption = { value: string; label: string };

/** A form field that opens a list to pick one option from, like a dropdown. */
export function SelectField({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
}) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  const selected = options.find((option) => option.value === value);

  function pick(next: string) {
    onChange(next);
    setOpen(false);
  }

  return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: colors.text }]}>{label}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${selected?.label ?? "none"}`}
        accessibilityHint="Opens the list to choose"
        onPress={() => setOpen(true)}
        style={({ pressed }) => [
          styles.input,
          { backgroundColor: colors.surface, borderColor: colors.border, opacity: pressed ? 0.7 : 1 },
        ]}
      >
        <Text style={[styles.value, { color: selected ? colors.text : colors.textMuted }]} numberOfLines={1}>
          {selected?.label ?? "Choose…"}
        </Text>
        <Icon name="expand" size={22} color={colors.textMuted} />
      </Pressable>

      <Modal visible={open} transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={() => setOpen(false)}>
        <Pressable accessibilityLabel="Close" style={[StyleSheet.absoluteFill, { backgroundColor: colors.scrim }]} onPress={() => setOpen(false)} />
        <View
          style={[
            styles.sheet,
            { backgroundColor: colors.surface, paddingBottom: insets.bottom + spacing.lg, boxShadow: colors.cardShadow },
          ]}
        >
          <View style={[styles.grabber, { backgroundColor: colors.border }]} />
          <Text style={[styles.sheetTitle, { color: colors.text }]}>{label}</Text>
          <ScrollView style={styles.options} contentContainerStyle={styles.optionsContent}>
            {options.map((option) => {
              const isSelected = option.value === value;
              return (
                <Pressable
                  key={option.value}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: isSelected }}
                  onPress={() => pick(option.value)}
                  style={({ pressed }) => [
                    styles.option,
                    { backgroundColor: isSelected ? colors.primarySoft : pressed ? colors.surfaceMuted : "transparent" },
                  ]}
                >
                  <Text style={[styles.optionText, { color: isSelected ? colors.primary : colors.text }]} numberOfLines={1}>
                    {option.label}
                  </Text>
                  {isSelected ? <Icon name="check" size={20} color={colors.primary} /> : null}
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: spacing.xs },
  label: { fontSize: 14, fontWeight: "600" },
  input: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    minHeight: 52,
  },
  value: { flex: 1, fontSize: 16 },
  sheet: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    paddingTop: spacing.sm,
    paddingHorizontal: spacing.lg,
    maxHeight: "70%",
  },
  grabber: { alignSelf: "center", width: 40, height: 5, borderRadius: 3, marginBottom: spacing.md },
  sheetTitle: { fontSize: 18, fontWeight: "800", marginBottom: spacing.sm, paddingHorizontal: spacing.xs },
  options: { flexGrow: 0 },
  optionsContent: { gap: 2 },
  option: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    minHeight: 52,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
  },
  optionText: { flex: 1, fontSize: 16, fontWeight: "600" },
});
