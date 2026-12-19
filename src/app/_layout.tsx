import { SplashScreen, Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { pingApi } from "@/lib/api";
import { authClient } from "@/lib/auth-client";

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const { data: session, isPending } = authClient.useSession();
  const loggedIn = !!session;

  // Wake the API and database while the user is still looking at the screen.
  useEffect(() => {
    pingApi();
  }, []);

  useEffect(() => {
    if (!isPending) SplashScreen.hide();
  }, [isPending]);

  // Keep the splash screen up until we know whether someone is logged in.
  if (isPending) return null;

  return (
    <>
      <StatusBar style="auto" />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Protected guard={loggedIn}>
          <Stack.Screen name="index" />
        </Stack.Protected>
        <Stack.Protected guard={!loggedIn}>
          <Stack.Screen name="sign-in" />
          <Stack.Screen name="sign-up" />
        </Stack.Protected>
      </Stack>
    </>
  );
}
