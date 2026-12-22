import { useState } from "react";
import { Pressable, StyleSheet, TextInput, View } from "react-native";
import { Icon } from "@/components/icon";
import { radius, spacing, useColors } from "@/constants/theme";

/**
 * Search box with a gray fill instead of the white card color, so it never looks like a card.
 * While typing it gets an orange outline; the × clears it.
 */
export function SearchField({
  value,
  onChangeText,
  placeholder,
}: {
  value: string;
  onChangeText: (text: string) => void;
  placeholder: string;
}) {
  const colors = useColors();
  const [focused, setFocused] = useState(false);
  return (
    <View style={[styles.box, { backgroundColor: colors.searchFill, borderColor: focused ? colors.primary : "transparent" }]}>
      <Icon name="search" size={20} color={focused ? colors.primary : colors.textMuted} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.textMuted}
        autoCorrect={false}
        returnKeyType="search"
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={[styles.input, { color: colors.text }]}
      />
      {value.length > 0 ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Clear search"
          hitSlop={8}
          onPress={() => onChangeText("")}
          style={[styles.clear, { backgroundColor: colors.textMuted }]}
        >
          <Icon name="close" size={12} color={colors.searchFill} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1.5,
    paddingHorizontal: spacing.md + 2,
    minHeight: 50,
  },
  input: { flex: 1, fontSize: 16, paddingVertical: spacing.sm },
  clear: { width: 20, height: 20, borderRadius: 10, alignItems: "center", justifyContent: "center" },
});
