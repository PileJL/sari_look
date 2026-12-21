import {
  getRecordingPermissionsAsync,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from "expo-audio";
import * as Haptics from "expo-haptics";
import { useEffect, useRef, useState } from "react";
import { Platform } from "react-native";
import { errorMessage } from "@/lib/errors";
import { useItems } from "@/lib/store-data";
import {
  type AskResult,
  askByVoice,
  MAX_RECORDING_MS,
  MIN_RECORDING_MS,
  recordingOptions,
  speak,
  spokenAnswer,
  stopSpeaking,
} from "@/lib/voice";

export type VoicePhase =
  | { kind: "idle" }
  | { kind: "listening" }
  | { kind: "thinking" }
  | { kind: "answer"; result: AskResult; spoken: string }
  | { kind: "note"; text: string; isError?: boolean };

const NOTE_MS = 3_500;

/** Turns the recorder's level in decibels (about -60 quiet to 0 loud) into 0–1. */
function toLevel(metering: number | undefined) {
  if (metering === undefined) return 0;
  return Math.min(1, Math.max(0, (metering + 55) / 50));
}

/** Press and hold to ask a price by voice; the answer is shown and spoken. */
export function useVoiceAsk() {
  const recorder = useAudioRecorder(recordingOptions);
  const recorderState = useAudioRecorderState(recorder, 120);
  const { data: items } = useItems();
  const [phase, setPhase] = useState<VoicePhase>({ kind: "idle" });
  // Android phones without a Filipino voice speak English; offer to install one.
  const [missingVoice, setMissingVoice] = useState(false);

  // Press state lives in refs: press-in and press-out race with the async recorder.
  const holding = useRef(false);
  const recording = useRef(false);
  const busy = useRef(false);
  const startedAt = useRef(0);
  const autoStop = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => () => {
    clearTimeout(autoStop.current);
    stopSpeaking();
  }, []);

  // Short notes ("Hold the mic while you talk") go away by themselves.
  useEffect(() => {
    if (phase.kind !== "note") return;
    const timer = setTimeout(() => setPhase({ kind: "idle" }), NOTE_MS);
    return () => clearTimeout(timer);
  }, [phase]);

  async function say(text: string) {
    const filipino = await speak(text);
    setMissingVoice(Platform.OS === "android" && !filipino);
  }

  async function start() {
    holding.current = true;
    stopSpeaking();
    if (busy.current || recording.current) return;

    if (items && items.length === 0) {
      holding.current = false;
      setPhase({ kind: "note", text: "Add your items first, then ask by voice." });
      return;
    }

    let permission = await getRecordingPermissionsAsync();
    if (!permission.granted) {
      // The permission dialog takes over the press, so this press only asks.
      holding.current = false;
      permission = await requestRecordingPermissionsAsync();
      setPhase(
        permission.granted
          ? { kind: "note", text: "Microphone allowed. Now hold the mic and ask." }
          : { kind: "note", text: "Allow the microphone in Settings to ask by voice.", isError: true },
      );
      return;
    }

    try {
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      // Released while the recorder was getting ready: that was a tap.
      if (!holding.current) {
        setPhase({ kind: "note", text: "Hold the mic while you talk." });
        return;
      }
      recorder.record();
      recording.current = true;
      startedAt.current = Date.now();
      setPhase({ kind: "listening" });
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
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
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    const duration = Date.now() - startedAt.current;
    try {
      await recorder.stop();
    } finally {
      // Back to normal playback so the spoken answer isn't quiet (iOS).
      await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(() => {});
    }
    const uri = recorder.uri;
    if (duration < MIN_RECORDING_MS || !uri) {
      setPhase({ kind: "note", text: "Hold the mic while you talk." });
      return;
    }

    busy.current = true;
    setPhase({ kind: "thinking" });
    try {
      const result = await askByVoice(uri);
      const spoken = spokenAnswer(result);
      setPhase({ kind: "answer", result, spoken });
      void Haptics.notificationAsync(
        result.matches.length > 0 ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning,
      );
      void say(spoken);
    } catch (error) {
      if (__DEV__) console.warn("Voice lookup failed", error);
      setPhase({ kind: "note", text: errorMessage(error), isError: true });
    } finally {
      busy.current = false;
    }
  }

  function dismiss() {
    stopSpeaking();
    setPhase({ kind: "idle" });
  }

  return {
    phase,
    missingVoice,
    /** Voice loudness 0–1 while listening. */
    level: phase.kind === "listening" ? toLevel(recorderState.metering) : 0,
    seconds: Math.floor(recorderState.durationMillis / 1000),
    start,
    finish,
    dismiss,
    repeat: (text: string) => void say(text),
  };
}

export type VoiceAsk = ReturnType<typeof useVoiceAsk>;
