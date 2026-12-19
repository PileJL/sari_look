import { useNetworkState } from "expo-network";
import { useEffect, useState } from "react";
import { StyleSheet, Text } from "react-native";
import { spacing, useColors } from "@/constants/theme";

function timeAgo(timestamp: number, now: number) {
  const minutes = Math.floor((now - timestamp) / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hr ago`;
  const days = Math.floor(hours / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
}

/** Tells the user whether the prices on screen are fresh. */
export function SyncStatus({
  updatedAt,
  isFetching,
  hasError,
}: {
  updatedAt: number;
  isFetching: boolean;
  hasError: boolean;
}) {
  const colors = useColors();
  const network = useNetworkState();
  const [now, setNow] = useState(() => Date.now());

  // Re-render every 30 s so "x min ago" stays accurate.
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);

  const offline = network.isConnected === false || network.isInternetReachable === false;
  const age = updatedAt ? timeAgo(updatedAt, now) : null;

  let text: string;
  let warn = false;
  if (offline) {
    text = age ? `Offline · showing prices saved ${age}` : "Offline";
    warn = true;
  } else if (isFetching) {
    text = "Updating…";
  } else if (hasError) {
    text = age ? `Couldn't update · showing prices saved ${age}` : "Couldn't update";
    warn = true;
  } else {
    text = age ? `Updated ${age}` : "";
  }

  if (!text) return null;
  return <Text style={[styles.text, { color: warn ? colors.danger : colors.textMuted }]}>{text}</Text>;
}

const styles = StyleSheet.create({
  text: { fontSize: 13, paddingHorizontal: spacing.lg, paddingBottom: spacing.sm },
});
