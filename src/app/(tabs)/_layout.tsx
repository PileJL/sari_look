import { TabList, Tabs, TabSlot, TabTrigger } from "expo-router/ui";
import { StyleSheet } from "react-native";
import { TabBar } from "@/components/tab-bar";
import { VoiceOverlay } from "@/components/voice-overlay";
import { useColors } from "@/constants/theme";
import { useVoiceAsk } from "@/lib/use-voice-ask";

export default function TabsLayout() {
  const colors = useColors();
  const voice = useVoiceAsk();

  return (
    <Tabs style={[styles.root, { backgroundColor: colors.background }]}>
      <TabSlot />
      {/* Drawn before the bar, so the mic button stays on top of the dimmed screen. */}
      <VoiceOverlay voice={voice} />
      <TabBar voice={voice} />
      {/* Defines the tabs; the visible buttons are in TabBar. */}
      <TabList style={styles.hidden}>
        <TabTrigger name="(items)" href="/" />
        <TabTrigger name="debts" href="/debts" />
      </TabList>
    </Tabs>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  hidden: { display: "none" },
});
