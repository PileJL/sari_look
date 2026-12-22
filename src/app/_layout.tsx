import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import { SplashScreen, Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { useColors } from "@/constants/theme";
import { pingApi } from "@/lib/api";
import { authClient } from "@/lib/auth-client";
import { CACHE_MAX_AGE, persister, queryClient } from "@/lib/query-client";

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  return (
    // Needed for drag gestures, like reordering categories.
    <GestureHandlerRootView style={{ flex: 1 }}>
      <PersistQueryClientProvider client={queryClient} persistOptions={{ persister, maxAge: CACHE_MAX_AGE }}>
        <RootNavigator />
      </PersistQueryClientProvider>
    </GestureHandlerRootView>
  );
}

function RootNavigator() {
  const colors = useColors();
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
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.background },
          headerTintColor: colors.primary,
          headerTitleStyle: { color: colors.text, fontWeight: "700" },
          headerShadowVisible: false,
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Protected guard={loggedIn}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="settings" options={{ title: "Store" }} />
          <Stack.Screen name="items/new" options={{ title: "Add item", presentation: "modal" }} />
          <Stack.Screen name="items/[id]" options={{ title: "Edit item", presentation: "modal" }} />
          <Stack.Screen name="categories/new" options={{ title: "Add category", presentation: "modal" }} />
          <Stack.Screen name="categories/[id]" options={{ title: "Rename category", presentation: "modal" }} />
          <Stack.Screen name="debt/new" options={{ title: "Add utang", presentation: "modal" }} />
          <Stack.Screen name="debt/pay" options={{ title: "Bayad", presentation: "modal" }} />
          <Stack.Screen name="debtors/[id]" options={{ title: "Edit person", presentation: "modal" }} />
        </Stack.Protected>
        <Stack.Protected guard={!loggedIn}>
          <Stack.Screen name="sign-in" options={{ headerShown: false }} />
          <Stack.Screen name="sign-up" options={{ headerShown: false }} />
        </Stack.Protected>
      </Stack>
    </>
  );
}
