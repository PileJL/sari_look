import { TabTrigger, type TabTriggerSlotProps } from "expo-router/ui";
import { useEffect, useState } from "react";
import { ActivityIndicator, Keyboard, Pressable, StyleSheet, Text, View } from "react-native";
import Animated, { useAnimatedStyle, withSpring } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Icon, type IconName } from "@/components/icon";
import { radius, spacing, useColors } from "@/constants/theme";
import type { VoiceAsk } from "@/lib/use-voice-ask";

/** Height of the bar itself, without the phone's bottom inset. */
export const TAB_BAR_HEIGHT = 66;
const MIC_SIZE = 74;
/** How far the mic button sticks up above the bar. */
const MIC_RISE = 26;

/** Space to leave at the bottom of a tab screen so nothing hides behind the bar. */
export function useTabBarSpace() {
  return TAB_BAR_HEIGHT + useSafeAreaInsets().bottom + spacing.xl;
}

/** True while the on-screen keyboard is open. */
function useKeyboardOpen() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const show = Keyboard.addListener("keyboardDidShow", () => setOpen(true));
    const hide = Keyboard.addListener("keyboardDidHide", () => setOpen(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return open;
}

export function TabBar({ voice }: { voice: VoiceAsk }) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  // Typing a search: get out of the way so the bar doesn't cover the results.
  if (useKeyboardOpen()) return null;

  return (
    // The wrapper is taller than the bar so the raised mic stays inside it and can be pressed.
    <View pointerEvents="box-none" style={[styles.wrapper, { height: TAB_BAR_HEIGHT + insets.bottom + MIC_RISE }]}>
      <View
        style={[
          styles.bar,
          { height: TAB_BAR_HEIGHT + insets.bottom, paddingBottom: insets.bottom, backgroundColor: colors.surface, boxShadow: colors.barShadow },
        ]}
      >
        <TabTrigger name="(items)" asChild>
          <TabButton icon="items" label="Items" />
        </TabTrigger>
        <View style={styles.micSpace} />
        <TabTrigger name="debts" asChild>
          <TabButton icon="debts" label="Debts" />
        </TabTrigger>
      </View>
      <MicButton voice={voice} />
    </View>
  );
}

function TabButton({ icon, label, isFocused, ...props }: Omit<TabTriggerSlotProps, "ref"> & { icon: IconName; label: string }) {
  const colors = useColors();
  return (
    <Pressable
      {...props}
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected: isFocused }}
      style={({ pressed }) => [styles.tab, { opacity: pressed ? 0.6 : 1 }]}
    >
      <View style={[styles.indicator, { backgroundColor: isFocused ? colors.primary : "transparent" }]} />
      <Icon name={icon} size={24} color={isFocused ? colors.primary : colors.textMuted} />
      <Text style={[styles.tabLabel, { color: isFocused ? colors.text : colors.textMuted, fontWeight: isFocused ? "700" : "500" }]}>
        {label}
      </Text>
    </Pressable>
  );
}

function MicButton({ voice }: { voice: VoiceAsk }) {
  const colors = useColors();
  const listening = voice.phase.kind === "listening";
  const thinking = voice.phase.kind === "thinking";

  const grow = useAnimatedStyle(() => ({
    transform: [{ scale: withSpring(listening ? 1.12 : 1, { damping: 14, stiffness: 220 }) }],
  }));

  return (
    <View pointerEvents="box-none" style={styles.micSlot}>
      <Animated.View style={grow}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Hold to ask a price"
          accessibilityHint="Press and hold, say the item, then let go"
          accessibilityState={{ busy: thinking }}
          disabled={thinking}
          onPressIn={() => void voice.start()}
          onPressOut={() => void voice.finish()}
          style={({ pressed }) => [
            styles.mic,
            {
              borderColor: colors.surface,
              backgroundImage: listening ? colors.listeningGradient : colors.gradient,
              boxShadow: colors.heroShadow,
              opacity: pressed && !listening ? 0.9 : 1,
            },
          ]}
        >
          {thinking ? <ActivityIndicator color="#FFFFFF" /> : <Icon name="mic" size={32} color="#FFFFFF" />}
        </Pressable>
      </Animated.View>
      <Text style={[styles.micLabel, { color: listening ? colors.danger : colors.textMuted }]}>
        {listening ? "Listening" : "Hold to ask"}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { position: "absolute", left: 0, right: 0, bottom: 0, justifyContent: "flex-end" },
  bar: {
    flexDirection: "row",
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
  },
  tab: { flex: 1, alignItems: "center", justifyContent: "center", gap: 3 },
  indicator: { position: "absolute", top: 0, width: 44, height: 3, borderBottomLeftRadius: 3, borderBottomRightRadius: 3 },
  tabLabel: { fontSize: 12 },
  micSpace: { width: MIC_SIZE + spacing.xl },
  micSlot: { position: "absolute", top: 0, left: 0, right: 0, alignItems: "center", gap: 2 },
  mic: {
    width: MIC_SIZE,
    height: MIC_SIZE,
    borderRadius: MIC_SIZE / 2,
    borderWidth: 5,
    alignItems: "center",
    justifyContent: "center",
  },
  micLabel: { fontSize: 11, fontWeight: "600" },
});
