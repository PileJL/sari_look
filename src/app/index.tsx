import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "@/components/form";
import { spacing, useColors } from "@/constants/theme";
import { authClient } from "@/lib/auth-client";

// Placeholder home screen. Phase 2 replaces this with the item list.
export default function Home() {
  const colors = useColors();
  const { data: session } = authClient.useSession();
  const [signingOut, setSigningOut] = useState(false);

  async function handleSignOut() {
    setSigningOut(true);
    // The route guard sends us back to sign-in once the session is gone.
    await authClient.signOut();
    setSigningOut(false);
  }

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <View style={styles.content}>
        <Text style={[styles.label, { color: colors.textMuted }]}>Logged in as</Text>
        <Text style={[styles.store, { color: colors.text }]}>{session?.user.name}</Text>
        <Text style={[styles.email, { color: colors.textMuted }]}>{session?.user.email}</Text>
      </View>
      <Button title="Log out" variant="plain" onPress={handleSignOut} loading={signingOut} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, padding: spacing.xl },
  content: { flex: 1, justifyContent: "center", alignItems: "center", gap: spacing.xs },
  label: { fontSize: 14 },
  store: { fontSize: 28, fontWeight: "700", textAlign: "center" },
  email: { fontSize: 16 },
});
