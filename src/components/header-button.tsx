import { Pressable, StyleSheet, Text } from "react-native";
import { spacing, useColors } from "@/constants/theme";

/** Text button for the navigation header. */
export function HeaderButton({ title, onPress }: { title: string; onPress: () => void }) {
  const colors = useColors();
  return (
    <Pressable accessibilityRole="button" onPress={onPress} hitSlop={8} style={({ pressed }) => ({ opacity: pressed ? 0.5 : 1 })}>
      <Text style={[styles.text, { color: colors.primary }]}>{title}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  text: { fontSize: 16, fontWeight: "600", paddingHorizontal: spacing.xs },
});
