import { ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Icon } from "@/components/icon";
import { useTabBarSpace } from "@/components/tab-bar";
import { radius, spacing, useColors } from "@/constants/theme";

/** Placeholder: the list of people who owe the store comes later. */
export default function Debts() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const bottomSpace = useTabBarSpace();

  return (
    <ScrollView contentContainerStyle={[styles.screen, { paddingTop: insets.top + spacing.md, paddingBottom: bottomSpace }]}>
      <Text style={[styles.title, { color: colors.text }]}>Debts</Text>
      <Text style={[styles.subtitle, { color: colors.textMuted }]}>Listahan ng utang</Text>

      <View style={[styles.card, { backgroundColor: colors.surface, boxShadow: colors.cardShadow }]}>
        <View style={[styles.icon, { backgroundColor: colors.primarySoft }]}>
          <Icon name="debts" size={34} color={colors.primary} />
        </View>
        <Text style={[styles.cardTitle, { color: colors.text }]}>Coming soon</Text>
        <Text style={[styles.cardText, { color: colors.textMuted }]}>
          {"You'll see everyone who owes the store here, how much, and since when."}
        </Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flexGrow: 1, paddingHorizontal: spacing.lg, gap: spacing.xs },
  title: { fontSize: 30, fontWeight: "800" },
  subtitle: { fontSize: 15 },
  card: { marginTop: spacing.xl, borderRadius: radius.xl, padding: spacing.xxl, alignItems: "center", gap: spacing.sm },
  icon: { width: 72, height: 72, borderRadius: 36, alignItems: "center", justifyContent: "center", marginBottom: spacing.sm },
  cardTitle: { fontSize: 20, fontWeight: "800" },
  cardText: { fontSize: 15, textAlign: "center", lineHeight: 21 },
});
