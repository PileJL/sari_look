import { RecordingPresets, type RecordingOptions } from "expo-audio";
import { File } from "expo-file-system";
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

/** "1L" → "1 litro", "500ml" → "500 ml", so the voice doesn't spell them out. */
function sayable(text: string) {
  return text
    .replace(/(\d+(?:\.\d+)?)\s*ml\b/gi, "$1 ml")
    .replace(/(\d+(?:\.\d+)?)\s*l\b/gi, "$1 litro")
    .replace(/(\d+(?:\.\d+)?)\s*kg\b/gi, "$1 kilo")
    .replace(/(\d+(?:\.\d+)?)\s*g\b/gi, "$1 grams");
}

function sayPrice(price: number) {
  const pesos = Math.floor(price);
  const centavos = Math.round((price - pesos) * 100);
  return centavos ? `${pesos} pesos at ${centavos} sentimo` : `${pesos} pesos`;
}

function sayItem(match: AskMatch) {
  return sayable(match.variant ? `${match.name} ${match.variant}` : match.name);
}

/** The sentence spoken back, in Taglish. */
export function spokenAnswer(result: AskResult) {
  const { matches, asked, transcript } = result;
  if (matches.length === 0) {
    if (!transcript || !asked) return "Pasensya na, hindi ko narinig nang maayos. Pakiulit lang po.";
    return `Pasensya na, wala akong nakitang ${asked} sa listahan.`;
  }
  if (matches.length === 1) {
    const [match] = matches as [AskMatch];
    const outOfStock = match.isAvailable ? "" : " Pero wala itong stock ngayon.";
    return `Ang ${sayItem(match)} ay ${sayPrice(match.price)}.${outOfStock}`;
  }
  return matches
    .map((match) => `${sayItem(match)}, ${sayPrice(match.price)}${match.isAvailable ? "" : ", walang stock"}.`)
    .join(" ");
}

// The Filipino voice, if the phone has one. Looked up once; an empty list
// (the speech engine not ready yet) is tried again next time.
let filipinoLanguage: string | null | undefined;

async function speechLanguage() {
  if (filipinoLanguage !== undefined) return filipinoLanguage;
  const voices = await Speech.getAvailableVoicesAsync().catch(() => []);
  if (voices.length === 0) return undefined;
  const voice = voices.find((v) => /^(fil|tl)([-_]|$)/i.test(v.language));
  filipinoLanguage = voice ? voice.language : null;
  return filipinoLanguage;
}

export async function speak(text: string) {
  await Speech.stop();
  const language = await speechLanguage();
  Speech.speak(text, {
    // Without a Filipino voice, an English one still reads Taglish understandably.
    language: language ?? (Platform.OS === "android" ? "en-PH" : undefined),
    rate: 0.95,
  });
}

export function stopSpeaking() {
  void Speech.stop();
}
