import {
  getRecordingPermissionsAsync,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from "expo-audio";
import { router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { radius, spacing, useColors } from "@/constants/theme";
import { errorMessage } from "@/lib/errors";
import { formatPrice, itemLabel } from "@/lib/store-data";
import {
  type AskResult,
  askByVoice,
  MAX_RECORDING_MS,
  MIN_RECORDING_MS,
  openVoiceInstall,
  recordingOptions,
  speak,
  spokenAnswer,
  stopSpeaking,
} from "@/lib/voice";

type Phase =
  | { kind: "idle" }
  | { kind: "listening" }
  | { kind: "thinking" }
  | { kind: "answer"; result: AskResult; spoken: string }
  | { kind: "note"; text: string; isError?: boolean };

/** Press and hold to ask a price by voice; the answer is shown and spoken. */
export function AskPanel() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const recorder = useAudioRecorder(recordingOptions);
  const recorderState = useAudioRecorderState(recorder, 250);
  const [phase, setPhase] = useState<Phase>({ kind: "idle" });
  // Android phones without a Filipino voice speak English; offer to install one.
  const [missingVoice, setMissingVoice] = useState(false);

  async function say(text: string) {
    const filipino = await speak(text);
    setMissingVoice(Platform.OS === "android" && !filipino);
  }

  // Press state lives in refs: press-in and press-out race with the async recorder.
  const holding = useRef(false);
  const recording = useRef(false);
  const startedAt = useRef(0);
  const autoStop = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => () => {
    clearTimeout(autoStop.current);
    stopSpeaking();
  }, []);

  async function start() {
    holding.current = true;
    stopSpeaking();
    if (phase.kind === "thinking" || recording.current) return;

    let permission = await getRecordingPermissionsAsync();
    if (!permission.granted) {
      // The permission dialog takes over the press, so this press only asks.
      holding.current = false;
      permission = await requestRecordingPermissionsAsync();
      setPhase(
        permission.granted
          ? { kind: "note", text: "Microphone allowed. Now hold the button and ask." }
          : { kind: "note", text: "Allow the microphone in Settings to ask by voice.", isError: true },
      );
      return;
    }

    try {
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      // Released while the recorder was getting ready: that was a tap.
      if (!holding.current) {
        setPhase({ kind: "note", text: "Hold the button while you talk." });
        return;
      }
      recorder.record();
      recording.current = true;
      startedAt.current = Date.now();
      setPhase({ kind: "listening" });
      autoStop.current = setTimeout(() => void finish(), MAX_RECORDING_MS);
    } catch {
      setPhase({ kind: "note", text: "Couldn't start the microphone. Try again.", isError: true });
    }
  }

  async function finish() {
    holding.current = false;
    if (!recording.current) return;
    recording.current = false;
    clearTimeout(autoStop.current);

    const duration = Date.now() - startedAt.current;
    try {
      await recorder.stop();
    } finally {
      // Back to normal playback so the spoken answer isn't quiet (iOS).
      await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(() => {});
    }
    const uri = recorder.uri;
    if (duration < MIN_RECORDING_MS || !uri) {
      setPhase({ kind: "note", text: "Hold the button while you talk." });
      return;
    }

    setPhase({ kind: "thinking" });
    try {
      const result = await askByVoice(uri);
      const spoken = spokenAnswer(result);
      setPhase({ kind: "answer", result, spoken });
      void say(spoken);
    } catch (error) {
      if (__DEV__) console.warn("Voice lookup failed", error);
      setPhase({ kind: "note", text: errorMessage(error), isError: true });
    }
  }

  const listening = phase.kind === "listening";
  const thinking = phase.kind === "thinking";
  const seconds = Math.floor(recorderState.durationMillis / 1000);

  return (
    <View
      style={[
        styles.panel,
        { backgroundColor: colors.surface, borderColor: colors.border, paddingBottom: insets.bottom + spacing.md },
      ]}
    >
      <Output
        phase={phase}
        missingVoice={missingVoice}
        onRepeat={(text) => void say(text)}
        onDismiss={() => setPhase({ kind: "idle" })}
      />

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Hold to ask a price"
        accessibilityHint="Press and hold, say the item, then let go"
        accessibilityState={{ busy: thinking }}
        disabled={thinking}
        onPressIn={() => void start()}
        onPressOut={() => void finish()}
        style={({ pressed }) => [
          styles.button,
          {
            backgroundColor: listening ? colors.danger : colors.primary,
            opacity: thinking ? 0.6 : pressed ? 0.85 : 1,
            transform: [{ scale: listening ? 1.03 : 1 }],
          },
        ]}
      >
        {thinking ? <ActivityIndicator color={colors.primaryText} /> : null}
        <Text style={[styles.buttonText, { color: colors.primaryText }]}>
          {listening ? `Listening… 0:${String(seconds).padStart(2, "0")}` : thinking ? "Hinahanap…" : "Hold to ask a price"}
        </Text>
      </Pressable>
    </View>
  );
}

type OutputProps = {
  phase: Phase;
  missingVoice: boolean;
  onRepeat: (text: string) => void;
  onDismiss: () => void;
};

function Output({ phase, missingVoice, onRepeat, onDismiss }: OutputProps) {
  const colors = useColors();

  if (phase.kind === "idle") return null;
  if (phase.kind === "listening") {
    return <Text style={[styles.hint, { color: colors.textMuted }]}>Say the item, then let go.</Text>;
  }
  if (phase.kind === "thinking") return null;
  if (phase.kind === "note") {
    return (
      <Text style={[styles.hint, { color: phase.isError ? colors.danger : colors.textMuted }]}>{phase.text}</Text>
    );
  }

  const { result, spoken } = phase;
  return (
    <View style={styles.answer}>
      <View style={styles.answerTop}>
        <Text style={[styles.transcript, { color: colors.textMuted }]} numberOfLines={2}>
          {result.transcript ? `"${result.transcript}"` : "Didn't catch that."}
        </Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Say it again" hitSlop={8} onPress={() => onRepeat(spoken)}>
          <Text style={[styles.link, { color: colors.primary }]}>Repeat</Text>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Close answer" hitSlop={8} onPress={onDismiss}>
          <Text style={[styles.link, { color: colors.textMuted }]}>Close</Text>
        </Pressable>
      </View>

      {result.matches.length === 0 ? (
        <Text style={[styles.notFound, { color: colors.text }]}>
          {result.asked ? `"${result.asked}" isn't in the list.` : "Try again, a little slower."}
        </Text>
      ) : (
        <ScrollView style={styles.matches} contentContainerStyle={styles.matchesContent}>
        {result.matches.map((match) => (
          <Pressable
            key={match.id}
            accessibilityRole="button"
            accessibilityLabel={`${itemLabel(match)}, ${formatPrice(match.price)}${match.isAvailable ? "" : ", unavailable"}`}
            onPress={() => router.push({ pathname: "/items/[id]", params: { id: match.id } })}
            style={({ pressed }) => [styles.match, { borderColor: colors.border, opacity: pressed ? 0.6 : 1 }]}
          >
            <Text style={[styles.matchName, { color: colors.text }, !match.isAvailable && styles.dimmed]} numberOfLines={1}>
              {itemLabel(match)}
              {match.isAvailable ? "" : "  · Unavailable"}
            </Text>
            <Text style={[styles.matchPrice, { color: colors.text }, !match.isAvailable && styles.dimmed]}>
              {formatPrice(match.price)}
            </Text>
          </Pressable>
        ))}
        </ScrollView>
      )}

      {missingVoice ? (
        <Pressable
          accessibilityRole="button"
          accessibilityHint="Opens your phone's voice settings to download the Filipino voice"
          hitSlop={8}
          onPress={() => void openVoiceInstall()}
        >
          <Text style={[styles.voiceHint, { color: colors.textMuted }]}>
            Sounds too English?{" "}
            <Text style={[styles.link, { color: colors.primary }]}>Install the Filipino voice</Text>
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    borderTopWidth: 1,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    gap: spacing.md,
  },
  button: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: spacing.sm,
    borderRadius: radius.lg,
    paddingVertical: spacing.xl,
  },
  buttonText: { fontSize: 18, fontWeight: "700" },
  hint: { fontSize: 15, textAlign: "center" },
  answer: { gap: spacing.sm },
  answerTop: { flexDirection: "row", alignItems: "center", gap: spacing.lg },
  transcript: { flex: 1, fontSize: 14, fontStyle: "italic" },
  link: { fontSize: 15, fontWeight: "600" },
  voiceHint: { fontSize: 14 },
  notFound: { fontSize: 17, fontWeight: "600" },
  matches: { maxHeight: 240 },
  matchesContent: { gap: spacing.sm },
  match: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  matchName: { flex: 1, fontSize: 16, fontWeight: "600" },
  matchPrice: { fontSize: 20, fontWeight: "800", fontVariant: ["tabular-nums"] },
  dimmed: { opacity: 0.5 },
});
