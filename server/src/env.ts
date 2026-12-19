import { z } from "zod";

const schema = z.object({
  DATABASE_URL: z.url(),
  BETTER_AUTH_SECRET: z.string().min(32),
  BETTER_AUTH_URL: z.url(),
  GEMINI_API_KEY: z.string().min(1),
  // Overridable without a code change if a model is retired or a faster one comes out.
  GEMINI_MODEL: z.string().min(1).default("gemini-3.5-flash-lite"),
  ALLOW_EXPO_GO: z
    .enum(["true", "false"])
    .default("false")
    .transform((value) => value === "true"),
  NODE_ENV: z.string().default("production"),
});

export const env = schema.parse(process.env);
