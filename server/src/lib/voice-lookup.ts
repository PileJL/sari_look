import { ApiError, GoogleGenAI, type ThinkingConfig, ThinkingLevel } from "@google/genai";
import { env } from "../env.js";

export type LookupItem = {
  id: string;
  name: string;
  variant: string | null;
  price: number;
  isAvailable: boolean;
};

export type LookupResult = {
  /** What Gemini heard, so the person can see if it misheard. */
  transcript: string;
  /** The product the person asked about, in their words ("Milo"); used when nothing matched. */
  asked: string;
  matches: LookupItem[];
};

/** Gemini's quota (free tier) ran out for now. */
export class LookupBusyError extends Error {}

const ai = new GoogleGenAI({
  apiKey: env.GEMINI_API_KEY,
  // responseJsonSchema and thinkingConfig are v1beta fields.
  httpOptions: { apiVersion: "v1beta", timeout: 20_000 },
});

const MAX_MATCHES = 8;

const instructions = `You work at a Filipino sari-sari store. You hear a short voice question in Tagalog, English or Taglish, usually asking the price of something ("Magkano ang ...?", "Meron ba kayong ...?").

You get the store's item list, one item per line as "number: name, variant". Find the items the person is asking about and return their numbers.

Rules:
- If they say a specific size or variant ("litro", "1L", "maliit", "malaki", "sachet"), return only that variant.
- If they don't say which variant, return every variant of that product.
- If they ask about several products, return the items for each one.
- Understand brand nicknames, Tagalog words and mispronunciations, but only return items that really are what they asked for. Never return a different product just because nothing matched.
- If nothing in the list matches, return an empty list.
- transcript: exactly what they said.
- asked: the product or products they asked about, short, in their words (e.g. "Milo", "Coke at yelo").`;

const schema = {
  type: "object",
  properties: {
    transcript: { type: "string" },
    asked: { type: "string" },
    matches: { type: "array", items: { type: "integer" } },
  },
  required: ["transcript", "asked", "matches"],
  propertyOrdering: ["transcript", "asked", "matches"],
};

/** Thinking adds seconds; this is a simple matching task, so keep it as low as the model allows. */
function thinkingFor(model: string): ThinkingConfig {
  if (/gemini-2\.5/.test(model)) return { thinkingBudget: 0 };
  return { thinkingLevel: ThinkingLevel.MINIMAL };
}

export async function lookUpPrices(
  audio: { data: Uint8Array; mimeType: string },
  storeItems: LookupItem[],
  model = env.GEMINI_MODEL,
): Promise<LookupResult> {
  // Numbers instead of ids: shorter for Gemini, and the server maps them back,
  // so an answer can only ever point at this store's real items and prices.
  const list = storeItems
    .map((item, index) => `${index + 1}: ${item.name}${item.variant ? `, ${item.variant}` : ""}`)
    .join("\n");

  let text: string | undefined;
  try {
    const response = await ai.models.generateContent({
      model,
      contents: [
        {
          role: "user",
          parts: [
            { text: `Store items:\n${list}` },
            { inlineData: { data: Buffer.from(audio.data).toString("base64"), mimeType: audio.mimeType } },
          ],
        },
      ],
      config: {
        systemInstruction: instructions,
        responseMimeType: "application/json",
        responseJsonSchema: schema,
        thinkingConfig: thinkingFor(model),
        temperature: 0,
      },
    });
    text = response.text;
  } catch (error) {
    if (error instanceof ApiError && error.status === 429) throw new LookupBusyError("Gemini quota reached");
    throw error;
  }

  const parsed = JSON.parse(text ?? "{}") as { transcript?: unknown; asked?: unknown; matches?: unknown };
  const numbers = Array.isArray(parsed.matches) ? parsed.matches : [];
  const seen = new Set<number>();
  const matches: LookupItem[] = [];
  for (const value of numbers) {
    if (typeof value !== "number" || !Number.isInteger(value) || seen.has(value)) continue;
    const item = storeItems[value - 1];
    if (!item) continue;
    seen.add(value);
    matches.push(item);
    if (matches.length === MAX_MATCHES) break;
  }

  return {
    transcript: typeof parsed.transcript === "string" ? parsed.transcript.trim() : "",
    asked: typeof parsed.asked === "string" ? parsed.asked.trim() : "",
    matches,
  };
}
