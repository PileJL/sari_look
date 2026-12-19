import { expoClient } from "@better-auth/expo/client";
import { createAuthClient } from "better-auth/react";
import * as SecureStore from "expo-secure-store";
import { API_URL } from "./config";

// The session token lives in SecureStore (encrypted, private to the app),
// so the family logs in once per phone.
export const authClient = createAuthClient({
  baseURL: `${API_URL}/api/auth`,
  plugins: [
    expoClient({
      scheme: "sarilook",
      storagePrefix: "sarilook",
      storage: SecureStore,
    }),
  ],
});

/** Turns a Better Auth error into a message for the screen. */
export function authErrorMessage(error: { status?: number; code?: string; message?: string }) {
  if (!error.status) return "Can't reach the server. Check your internet connection.";
  switch (error.code) {
    case "INVALID_EMAIL_OR_PASSWORD":
      return "Wrong email or password.";
    case "USER_ALREADY_EXISTS":
    case "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL":
      return "That email already has a store account.";
    case "PASSWORD_TOO_SHORT":
      return "Password must be at least 8 characters.";
    case "INVALID_EMAIL":
      return "That email doesn't look right.";
    default:
      return error.message || "Something went wrong. Please try again.";
  }
}
