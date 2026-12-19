import { createAsyncStoragePersister } from "@tanstack/query-async-storage-persister";
import { focusManager, onlineManager, QueryClient } from "@tanstack/react-query";
import * as Network from "expo-network";
import Storage from "expo-sqlite/kv-store";
import { AppState, Platform } from "react-native";

const SECOND = 1000;
const DAY = 24 * 60 * 60 * SECOND;

/** A saved copy older than this is thrown away instead of shown. */
export const CACHE_MAX_AGE = 7 * DAY;

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Data counts as fresh for 30 s; after that, opening a screen or
      // returning to the app refreshes it in the background.
      staleTime: 30 * SECOND,
      // Keep data around as long as the saved copy may live.
      gcTime: CACHE_MAX_AGE,
      retry: 1,
    },
  },
});

// The saved copy lives in the app's private SQLite key-value store.
export const persister = createAsyncStoragePersister({
  storage: Storage,
  key: "sarilook-query-cache",
});

// Pause requests while offline and resume when the connection returns.
onlineManager.setEventListener((setOnline) => {
  const subscription = Network.addNetworkStateListener((state) => {
    setOnline(state.isConnected !== false);
  });
  return () => subscription.remove();
});

// Refresh stale data when the app comes back to the foreground.
if (Platform.OS !== "web") {
  AppState.addEventListener("change", (status) => {
    focusManager.setFocused(status === "active");
  });
}

/** Forgets every saved list. Called on logout so another store never sees them. */
export async function clearSavedData() {
  queryClient.clear();
  await persister.removeClient();
}
