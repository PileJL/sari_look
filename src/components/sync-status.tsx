import { useNetworkState } from "expo-network";
import { useEffect, useState } from "react";

function timeAgo(timestamp: number, now: number) {
  const minutes = Math.floor((now - timestamp) / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hr ago`;
  const days = Math.floor(hours / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
}

/** Says whether the prices on screen are fresh, e.g. "Updated 5 min ago" or "Offline · saved 2 hr ago". */
export function useSyncStatus({
  updatedAt,
  isFetching,
  hasError,
}: {
  updatedAt: number;
  isFetching: boolean;
  hasError: boolean;
}): { text: string; warn: boolean } | null {
  const network = useNetworkState();
  const [now, setNow] = useState(() => Date.now());

  // Re-render every 30 s so "x min ago" stays accurate.
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);

  const offline = network.isConnected === false || network.isInternetReachable === false;
  const age = updatedAt ? timeAgo(updatedAt, now) : null;

  if (offline) return { text: age ? `Offline · saved ${age}` : "Offline", warn: true };
  if (isFetching) return { text: "Updating…", warn: false };
  if (hasError) return { text: age ? `Couldn't update · saved ${age}` : "Couldn't update", warn: true };
  return age ? { text: `Updated ${age}`, warn: false } : null;
}
