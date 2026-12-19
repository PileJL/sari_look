import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { Button } from "@/components/form";
import { spacing, useColors } from "@/constants/theme";

/** Centered loading, empty or error state. */
export function Message({
  loading,
  title,
  text,
  actionTitle,
  onAction,
}: {
  loading?: boolean;
  title?: string;
  text?: string;
  actionTitle?: string;
  onAction?: () => void;
}) {
  const colors = useColors();
  return (
    <View style={styles.container}>
      {loading ? <ActivityIndicator size="large" color={colors.primary} /> : null}
      {title ? <Text style={[styles.title, { color: colors.text }]}>{title}</Text> : null}
      {text ? <Text style={[styles.text, { color: colors.textMuted }]}>{text}</Text> : null}
      {actionTitle && onAction ? (
        <View style={styles.action}>
          <Button title={actionTitle} onPress={onAction} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, alignItems: "center", justifyContent: "center", padding: spacing.xl, gap: spacing.sm },
  title: { fontSize: 18, fontWeight: "700", textAlign: "center" },
  text: { fontSize: 15, textAlign: "center" },
  action: { marginTop: spacing.md, alignSelf: "stretch" },
});
