import { ApiError } from "./api";

/** A message to show the user for a failed request. */
export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 401) return "You were logged out. Please log in again.";
    // 503: the API says the AI is overloaded, with a message worth showing.
    if (error.status === 503 && !error.message.startsWith("Request failed")) return error.message;
    if (error.status >= 500) return "The server had a problem. Please try again.";
    return error.message;
  }
  // fetch() itself failed: no connection or the server is unreachable.
  return "Can't reach the server. Check your internet connection.";
}
