import { RecordingPresets, type RecordingOptions } from "expo-audio";
import { File } from "expo-file-system";
import * as IntentLauncher from "expo-intent-launcher";
import * as Speech from "expo-speech";
import { Platform } from "react-native";
import { apiFetch } from "./api";

export type AskMatch = {
  id: string;
  name: string;
  variant: string | null;
  price: number;
  isAvailable: boolean;
};

export type AskResult = {
  transcript: string;
  asked: string;
  matches: AskMatch[];
};

/** Longest question we record; the recording stops by itself after this. */
export const MAX_RECORDING_MS = 15_000;
/** Shorter than this is a tap, not a question. */
export const MIN_RECORDING_MS = 600;

// Speech only needs a small file: mono, 16 kHz. Android records AAC (.aac), iOS AAC in .m4a.
// Both are formats Gemini reads directly.
export const recordingOptions: RecordingOptions = {
  ...RecordingPresets.HIGH_QUALITY,
  sampleRate: 16_000,
  numberOfChannels: 1,
  bitRate: 32_000,
  // Voice level, so the listening screen moves when someone talks.
  isMeteringEnabled: true,
  android: { extension: ".aac", outputFormat: "aac_adts", audioEncoder: "aac" },
};

/** Sends the recording to the API, which returns the matching items with prices from the database. */
export function askByVoice(uri: string) {
  // expo/fetch (the app's fetch) can't upload React Native's { uri, name, type }
  // form parts; an expo-file-system File is a Blob it can send. The server reads
  // the format from the file name's extension (.aac or .m4a).
  const file = new File(uri);
  const form = new FormData();
  form.append("audio", file, file.name);
  return apiFetch<AskResult>("/api/ask", { method: "POST", body: form });
}

const ONES = [
  "zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten",
  "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen",
];
const TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];
const SCALES: [number, string][] = [[1_000_000, "million"], [1_000, "thousand"], [100, "hundred"]];

/**
 * 140 → "one hundred forty". Numbers are spelled out in English because a Filipino
 * voice reads digits in Tagalog ("isang daan at apatnapu"), which nobody says in a store.
 */
function englishNumber(n: number): string {
  if (n < 20) return ONES[n]!;
  if (n < 100) return TENS[Math.floor(n / 10)]! + (n % 10 ? ` ${ONES[n % 10]}` : "");
  const [scale, name] = SCALES.find(([size]) => n >= size)!;
  const rest = n % scale;
  return `${englishNumber(Math.floor(n / scale))} ${name}${rest ? ` ${englishNumber(rest)}` : ""}`;
}

/** "1.5" → "one point five". */
function englishDecimal(text: string) {
  const [whole, fraction] = text.split(".");
  const words = englishNumber(Number(whole));
  if (!fraction) return words;
  return `${words} point ${[...fraction].map((digit) => ONES[Number(digit)]).join(" ")}`;
}

/** "1.5L" → "one point five liters", "500ml" → "five hundred milliliters". */
function sayable(text: string) {
  return text
    .replace(/(\d+(?:\.\d+)?)\s*ml\b/gi, "$1 milliliters")
    .replace(/(\d+(?:\.\d+)?)\s*l\b/gi, (_, amount: string) => `${amount} ${amount === "1" ? "liter" : "liters"}`)
    .replace(/(\d+(?:\.\d+)?)\s*kg\b/gi, "$1 kilo")
    .replace(/(\d+(?:\.\d+)?)\s*g\b/gi, "$1 grams")
    .replace(/\d+(?:\.\d+)?/g, englishDecimal);
}

/** 9 → "nine pesos", 12.5 → "twelve pesos and fifty centavos". */
function sayPrice(price: number) {
  const pesos = Math.floor(price);
  const centavos = Math.round((price - pesos) * 100);
  const pesoWords = `${englishNumber(pesos)} ${pesos === 1 ? "peso" : "pesos"}`;
  if (!centavos) return pesoWords;
  const centavoWords = `${englishNumber(centavos)} ${centavos === 1 ? "centavo" : "centavos"}`;
  return pesos ? `${pesoWords} and ${centavoWords}` : centavoWords;
}

function sayItem(match: AskMatch) {
  return sayable(match.variant ? `${match.name} ${match.variant}` : match.name);
}

/** The sentence spoken back, in Taglish. The price comes first: "140 pesos ang Red Horse 1L." */
export function spokenAnswer(result: AskResult) {
  const { matches, asked, transcript } = result;
  if (matches.length === 0) {
    if (!transcript || !asked) return "Pasensya na, hindi ko narinig nang maayos. Pakiulit lang po.";
    return `Pasensya na, wala akong nakitang ${asked} sa listahan.`;
  }
  if (matches.length === 1) {
    const [match] = matches as [AskMatch];
    const outOfStock = match.isAvailable ? "" : " Pero wala itong stock ngayon.";
    return `${sayPrice(match.price)} ang ${sayItem(match)}.${outOfStock}`;
  }
  return matches
    .map((match) => `${sayPrice(match.price)} ang ${sayItem(match)}${match.isAvailable ? "" : ", walang stock"}.`)
    .join(" ");
}

// Android's Google engine also lists voices that aren't downloaded (or were
// removed), and JavaScript can't tell which. So a Filipino voice counts as
// working only once it actually starts talking; one that stays silent is skipped
// until the user comes back from installing voices.
let workingVoice: Speech.Voice | undefined;
const silentVoices = new Set<string>();

/** How long a voice gets to start talking before we give up on it. */
const START_TIMEOUT_MS = 2_500;
const RATE = 0.95;

/** Higher is better: enhanced voices first, then ones that work offline. */
function voiceScore(voice: Speech.Voice) {
  let score = 0;
  if (voice.quality === Speech.VoiceQuality.Enhanced) score += 2;
  if (!/network/i.test(voice.identifier)) score += 1;
  return score;
}

async function filipinoVoiceToTry() {
  if (workingVoice) return workingVoice;
  const voices = await Speech.getAvailableVoicesAsync().catch(() => []);
  return voices
    .filter((v) => /^(fil|tl)([-_]|$)/i.test(v.language) && !silentVoices.has(v.identifier))
    .sort((a, b) => voiceScore(b) - voiceScore(a))[0];
}

/** Speaks with a voice; resolves with whether it started talking in time. */
function trySpeak(text: string, voice: Speech.Voice) {
  return new Promise<boolean>((resolve) => {
    let settled = false;
    const settle = (started: boolean) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(started);
    };
    const timer = setTimeout(() => settle(false), START_TIMEOUT_MS);
    Speech.speak(text, {
      voice: voice.identifier,
      language: voice.language,
      rate: RATE,
      onStart: () => settle(true),
      // Stopped by the user (Repeat, a new question): not the voice's fault.
      onStopped: () => settle(true),
      onError: () => settle(false),
    });
  });
}

/**
 * Android only: opens the speech engine's "install voice data" screen, where the
 * user picks Filipino. Android doesn't let apps download voices themselves.
 */
export async function openVoiceInstall() {
  try {
    await IntentLauncher.startActivityAsync("android.speech.tts.engine.INSTALL_TTS_DATA");
  } catch {
    // Some engines don't offer that screen; the text-to-speech settings always exist.
    await IntentLauncher.startActivityAsync(IntentLauncher.ActivityAction.TTS_SETTINGS).catch(() => {});
  }
  // Back from the settings: voices may have been installed, so try them all again.
  silentVoices.clear();
  workingVoice = undefined;
}

/** Speaks the answer; resolves with whether a Filipino voice was used. */
export async function speak(text: string) {
  await Speech.stop();
  const voice = await filipinoVoiceToTry();
  if (voice) {
    if (await trySpeak(text, voice)) {
      workingVoice = voice;
      return true;
    }
    if (__DEV__) console.log(`Filipino voice ${voice.identifier} didn't start; using English`);
    workingVoice = undefined;
    silentVoices.add(voice.identifier);
    await Speech.stop();
  }
  // Without a Filipino voice, an English one still reads the answer understandably.
  // Android needs a plain language code here ("en", not "en-PH").
  Speech.speak(text, { language: Platform.OS === "android" ? "en" : undefined, rate: RATE });
  return false;
}

export function stopSpeaking() {
  void Speech.stop();
}
