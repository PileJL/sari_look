import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { expo } from "@better-auth/expo";
import { betterAuth } from "better-auth";
import { db } from "./db/index.js";
import * as schema from "./db/schema.js";
import { env } from "./env.js";

const DAY = 60 * 60 * 24;

// One account = one store. The whole family shares the login, so sessions are
// long-lived and renewed while the app keeps being used.
export const auth = betterAuth({
  baseURL: env.BETTER_AUTH_URL,
  secret: env.BETTER_AUTH_SECRET,
  database: drizzleAdapter(db, { provider: "pg", schema }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
  },
  session: {
    expiresIn: 90 * DAY,
    updateAge: DAY,
  },
  plugins: [expo()],
  trustedOrigins: [
    "sarilook://",
    // Expo Go identifies itself with exp:// origins.
    ...(env.ALLOW_EXPO_GO ? ["exp://", "exp://**"] : []),
  ],
});

export type Session = typeof auth.$Infer.Session;
