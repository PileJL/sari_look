import { authClient } from "./auth-client";
import { API_URL } from "./config";

/**
 * Wakes the API and the database so the first real request is fast.
 * Fire-and-forget: failures are ignored.
 */
export function pingApi() {
  fetch(`${API_URL}/api/ping`).catch(() => {});
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

/** Authenticated request to the SariLook API; the response is JSON. */
export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  const cookie = await authClient.getCookie();
  if (cookie) headers.set("Cookie", cookie);
  // String bodies are JSON; FormData sets its own multipart type.
  if (typeof init.body === "string" && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(`${API_URL}${path}`, {
    ...init,
    headers,
    // The session cookie is set by hand above; "include" would interfere.
    credentials: "omit",
  });

  const body = await response.json().catch(() => null);
  if (response.status === 401) {
    // Session expired or was revoked (e.g. password changed): the route
    // guard sends the user back to the login screen.
    void authClient.signOut();
  }
  if (!response.ok) {
    throw new ApiError(body?.error ?? `Request failed (${response.status})`, response.status);
  }
  return body as T;
}
