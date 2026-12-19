const apiUrl = process.env.EXPO_PUBLIC_API_URL;

if (!apiUrl) {
  throw new Error("EXPO_PUBLIC_API_URL is not set. Add it to the .env file.");
}

/** Base URL of the SariLook API, without a trailing slash. */
export const API_URL = apiUrl.replace(/\/+$/, "");
