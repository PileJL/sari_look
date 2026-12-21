import { router } from "expo-router";
import { useEffect } from "react";
import { ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  FadeOut,
  FadeOutDown,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Icon } from "@/components/icon";
import { TAB_BAR_HEIGHT } from "@/components/tab-bar";
import { radius, spacing, useColors } from "@/constants/theme";
import { formatPrice, itemLabel } from "@/lib/store-data";
import type { VoiceAsk } from "@/lib/use-voice-ask";
import type { AskMatch } from "@/lib/voice";
import { openVoiceInstall } from "@/lib/voice";

/** Everything the mic shows: listening, searching, the answer card and short notes. */
export function VoiceOverlay({ voice }: { voice: VoiceAsk }) {
  const { phase, dismiss } = voice;

  if (phase.kind === "idle") return null;
  if (phase.kind === "note") return <Note text={phase.text} isError={phase.isError} />;

  return (
    <Scrim onPress={phase.kind === "answer" ? dismiss : undefined}>
      {phase.kind === "answer" ? (
        <AnswerCard voice={voice} />
      ) : (
        <Listening thinking={phase.kind === "thinking"} level={voice.level} seconds={voice.seconds} />
      )}
    </Scrim>
  );
}

function Scrim({ onPress, children }: { onPress?: () => void; children: React.ReactNode }) {
  const colors = useColors();
  return (
    // While listening nothing here takes touches, so the finger on the mic isn't interrupted.
    <View style={StyleSheet.absoluteFill} pointerEvents={onPress ? "auto" : "none"}>
      <Animated.View entering={FadeIn.duration(180)} exiting={FadeOut.duration(180)} style={StyleSheet.absoluteFill}>
        <Pressable
          accessibilityLabel="Close"
          disabled={!onPress}
          onPress={onPress}
          style={[StyleSheet.absoluteFill, { backgroundColor: colors.scrim }]}
        />
      </Animated.View>
      {children}
    </View>
  );
}

function Listening({ thinking, level, seconds }: { thinking: boolean; level: number; seconds: number }) {
  const colors = useColors();
  const insets = useSafeAreaInsets();

  // A ring that keeps pulsing outward while the app is listening.
  const pulse = useSharedValue(0);
  useEffect(() => {
    pulse.value = withRepeat(withTiming(1, { duration: 1400, easing: Easing.out(Easing.quad) }), -1, false);
  }, [pulse]);

  const pulseStyle = useAnimatedStyle(() => ({
    opacity: thinking ? 0 : 0.5 * (1 - pulse.value),
    transform: [{ scale: 1 + pulse.value * 0.9 }],
  }));
  // The inner glow grows with the voice.
  const voiceStyle = useAnimatedStyle(() => ({
    transform: [{ scale: withSpring(1 + level * 0.45, { damping: 12, stiffness: 180 }) }],
  }));

  return (
    <Animated.View
      entering={FadeIn.duration(200)}
      exiting={FadeOut.duration(150)}
      style={[styles.listening, { paddingBottom: TAB_BAR_HEIGHT + insets.bottom }]}
      pointerEvents="none"
    >
      <View style={styles.orb}>
        <Animated.View style={[styles.ring, { backgroundColor: colors.primary }, pulseStyle]} />
        <Animated.View style={[styles.glow, { backgroundColor: "rgba(255, 140, 70, 0.35)" }, voiceStyle]} />
        <View style={[styles.core, { backgroundImage: colors.gradient }]}>
          {thinking ? <ActivityIndicator size="large" color="#FFFFFF" /> : <Icon name="mic" size={44} color="#FFFFFF" />}
        </View>
      </View>
      <Text style={styles.listeningTitle}>{thinking ? "Hinahanap…" : "Nakikinig…"}</Text>
      <Text style={styles.listeningText}>
        {thinking ? "Looking up the price" : `Say the item, then let go · 0:${String(seconds).padStart(2, "0")}`}
      </Text>
    </Animated.View>
  );
}

function AnswerCard({ voice }: { voice: VoiceAsk }) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  if (voice.phase.kind !== "answer") return null;
  const { result, spoken } = voice.phase;
  const [first, ...rest] = result.matches;
  const single = result.matches.length === 1;

  return (
    <Animated.View
      entering={FadeInDown.springify().damping(18).stiffness(160)}
      exiting={FadeOutDown.duration(160)}
      style={[
        styles.card,
        { bottom: TAB_BAR_HEIGHT + insets.bottom + spacing.xl + 8, backgroundColor: colors.surface, boxShadow: colors.cardShadow },
      ]}
    >
      <View style={styles.cardTop}>
        <View style={styles.cardTopText}>
          <Text style={[styles.overline, { color: colors.textMuted }]}>You asked</Text>
          <Text style={[styles.transcript, { color: colors.text }]} numberOfLines={2}>
            {result.transcript ? `“${result.transcript}”` : "Didn't catch that."}
          </Text>
        </View>
        <RoundButton icon="speaker" label="Say it again" onPress={() => voice.repeat(spoken)} tinted />
        <RoundButton icon="close" label="Close" onPress={voice.dismiss} />
      </View>

      {!first ? (
        <View style={[styles.notFound, { backgroundColor: colors.surfaceMuted }]}>
          <Icon name="notFound" size={28} color={colors.textMuted} />
          <Text style={[styles.notFoundText, { color: colors.text }]}>
            {result.asked ? `“${result.asked}” isn't in the list.` : "Try again, a little slower."}
          </Text>
        </View>
      ) : single ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${itemLabel(first)}, ${formatPrice(first.price)}. Tap to edit.`}
          onPress={() => openItem(first, voice.dismiss)}
          style={({ pressed }) => [styles.hero, { backgroundImage: colors.gradient, opacity: pressed ? 0.85 : 1 }]}
        >
          <Text style={styles.heroName} numberOfLines={2}>
            {itemLabel(first)}
          </Text>
          <Text style={styles.heroPrice}>{formatPrice(first.price)}</Text>
          {!first.isAvailable ? <Text style={styles.heroBadge}>Unavailable right now</Text> : null}
        </Pressable>
      ) : (
        <ScrollView style={styles.matches} contentContainerStyle={styles.matchesContent}>
          {[first, ...rest].map((match) => (
            <MatchRow key={match.id} match={match} onPress={() => openItem(match, voice.dismiss)} />
          ))}
        </ScrollView>
      )}

      {voice.missingVoice && Platform.OS === "android" ? (
        <Pressable
          accessibilityRole="button"
          accessibilityHint="Opens your phone's voice settings to download the Filipino voice"
          hitSlop={8}
          onPress={() => void openVoiceInstall()}
        >
          <Text style={[styles.voiceHint, { color: colors.textMuted }]}>
            Sounds too English? <Text style={{ color: colors.primary, fontWeight: "700" }}>Install the Filipino voice</Text>
          </Text>
        </Pressable>
      ) : null}
    </Animated.View>
  );
}

function openItem(match: AskMatch, dismiss: () => void) {
  dismiss();
  router.push({ pathname: "/items/[id]", params: { id: match.id } });
}

function MatchRow({ match, onPress }: { match: AskMatch; onPress: () => void }) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${itemLabel(match)}, ${formatPrice(match.price)}${match.isAvailable ? "" : ", unavailable"}`}
      onPress={onPress}
      style={({ pressed }) => [styles.match, { backgroundColor: colors.surfaceMuted, opacity: pressed ? 0.6 : 1 }]}
    >
      <View style={[styles.matchText, !match.isAvailable && styles.dimmed]}>
        <Text style={[styles.matchName, { color: colors.text }]} numberOfLines={1}>
          {match.name}
        </Text>
        {match.variant || !match.isAvailable ? (
          <Text style={[styles.matchVariant, { color: match.isAvailable ? colors.textMuted : colors.danger }]} numberOfLines={1}>
            {[match.variant, match.isAvailable ? null : "Unavailable"].filter(Boolean).join(" · ")}
          </Text>
        ) : null}
      </View>
      <Text style={[styles.matchPrice, { color: colors.primary }, !match.isAvailable && styles.dimmed]}>{formatPrice(match.price)}</Text>
    </Pressable>
  );
}

function RoundButton({ icon, label, onPress, tinted }: { icon: "speaker" | "close"; label: string; onPress: () => void; tinted?: boolean }) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      onPress={onPress}
      style={({ pressed }) => [
        styles.round,
        { backgroundColor: tinted ? colors.primarySoft : colors.surfaceMuted, opacity: pressed ? 0.6 : 1 },
      ]}
    >
      <Icon name={icon} size={20} color={tinted ? colors.primary : colors.textMuted} />
    </Pressable>
  );
}

function Note({ text, isError }: { text: string; isError?: boolean }) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  return (
    <Animated.View
      entering={FadeInDown.duration(220)}
      exiting={FadeOut.duration(200)}
      pointerEvents="none"
      style={[
        styles.note,
        {
          bottom: TAB_BAR_HEIGHT + insets.bottom + spacing.xl + 8,
          backgroundColor: isError ? colors.dangerSurface : colors.text,
          boxShadow: colors.cardShadow,
        },
      ]}
    >
      <Text style={[styles.noteText, { color: isError ? colors.danger : colors.background }]}>{text}</Text>
    </Animated.View>
  );
}

const ORB = 132;

const styles = StyleSheet.create({
  listening: { ...StyleSheet.absoluteFill, alignItems: "center", justifyContent: "center", gap: spacing.sm },
  orb: { width: ORB * 2, height: ORB * 2, alignItems: "center", justifyContent: "center" },
  ring: { position: "absolute", width: ORB, height: ORB, borderRadius: ORB / 2 },
  glow: { position: "absolute", width: ORB * 1.35, height: ORB * 1.35, borderRadius: ORB },
  core: { width: ORB, height: ORB, borderRadius: ORB / 2, alignItems: "center", justifyContent: "center" },
  listeningTitle: { color: "#FFFFFF", fontSize: 28, fontWeight: "800" },
  listeningText: { color: "rgba(255, 255, 255, 0.8)", fontSize: 15, fontVariant: ["tabular-nums"] },

  card: { position: "absolute", left: spacing.lg, right: spacing.lg, borderRadius: radius.xl, padding: spacing.lg, gap: spacing.md },
  cardTop: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  cardTopText: { flex: 1, gap: 2 },
  overline: { fontSize: 12, fontWeight: "600", textTransform: "uppercase", letterSpacing: 0.6 },
  transcript: { fontSize: 16, fontWeight: "600" },
  round: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },

  hero: { borderRadius: radius.lg, padding: spacing.lg, gap: spacing.xs },
  heroName: { color: "#FFFFFF", fontSize: 18, fontWeight: "700" },
  heroPrice: { color: "#FFFFFF", fontSize: 44, fontWeight: "800", fontVariant: ["tabular-nums"] },
  heroBadge: {
    alignSelf: "flex-start",
    color: "#FFFFFF",
    backgroundColor: "rgba(0, 0, 0, 0.22)",
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    fontSize: 12,
    fontWeight: "700",
    overflow: "hidden",
  },

  matches: { maxHeight: 280 },
  matchesContent: { gap: spacing.sm },
  match: { flexDirection: "row", alignItems: "center", gap: spacing.md, borderRadius: radius.md, padding: spacing.md },
  matchText: { flex: 1, gap: 2 },
  matchName: { fontSize: 16, fontWeight: "700" },
  matchVariant: { fontSize: 14 },
  matchPrice: { fontSize: 22, fontWeight: "800", fontVariant: ["tabular-nums"] },
  dimmed: { opacity: 0.5 },

  notFound: { flexDirection: "row", alignItems: "center", gap: spacing.md, borderRadius: radius.lg, padding: spacing.lg },
  notFoundText: { flex: 1, fontSize: 17, fontWeight: "600" },
  voiceHint: { fontSize: 14, textAlign: "center" },

  note: {
    position: "absolute",
    left: spacing.xl,
    right: spacing.xl,
    borderRadius: radius.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  noteText: { fontSize: 15, fontWeight: "600", textAlign: "center" },
});
