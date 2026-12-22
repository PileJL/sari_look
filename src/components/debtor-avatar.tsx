import { StyleSheet, Text, View } from "react-native";
import { useTint } from "@/constants/theme";
import { initials } from "@/lib/debts";

/** Same name, same color, on every screen and every phone. */
function colorIndex(name: string) {
  let hash = 0;
  for (const char of name.toLowerCase()) hash = (hash * 31 + char.charCodeAt(0)) | 0;
  return Math.abs(hash);
}

/** A colored circle with the person's initials. */
export function DebtorAvatar({ name, size = 46 }: { name: string; size?: number }) {
  const tint = useTint(colorIndex(name));
  return (
    <View style={[styles.avatar, { width: size, height: size, borderRadius: size / 2, backgroundColor: tint.soft }]}>
      <Text style={[styles.text, { color: tint.strong, fontSize: size * 0.36 }]}>{initials(name)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  avatar: { alignItems: "center", justifyContent: "center" },
  text: { fontWeight: "800" },
});
