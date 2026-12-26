import "@/global.css";

import { PortalHost } from "@rn-primitives/portal";
import { useFonts } from "expo-font";
import { router, SplashScreen, Stack, type ErrorBoundaryProps } from "expo-router";
import { ThemeProvider } from "expo-router/react-navigation";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { View } from "react-native";

import { OfflineBanner } from "@/components/offline-banner";
import { useAnalytics } from "@/features/analytics/analytics";
import { ConsentSheet } from "@/features/analytics/consent-sheet";
import { applyStoredAppearance } from "@/features/appearance/appearance";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { usePushNotifications } from "@/features/notifications/push";
import { SessionProvider } from "@/features/session/session";
import { useOfflineCheckinFlush } from "@/features/visits/offline-checkin-queue";
import { installGlobalErrorReporting, reportError } from "@/lib/error-reporting";
import { HILL_FONTS } from "@/design/hill-type";
import { primitive } from "@/design/tokens";
import { QueryProvider } from "@/lib/query-provider";
import { stackScreenOptions } from "@/lib/screen-options";
import { useSilentUpdates } from "@/lib/ota";
import { NAV_THEME, useIOSColors } from "@/lib/theme";

installGlobalErrorReporting();
// Until the heading font is in, titles would show in the system face and then jump.
void SplashScreen.preventAutoHideAsync();

// Expo Router renders this in place of the whole app when a screen throws while rendering. It sits
// outside the providers above, so it uses nothing from them.
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  useEffect(() => {
    reportError(error, "error-boundary");
  }, [error]);

  return (
    <View className="flex-1 items-center justify-center gap-4 bg-background px-8">
      <Text variant="title" className="text-center">
        页面出了点问题
      </Text>
      <Text variant="body" className="text-center text-muted-foreground">
        我们已经记下这次错误。可以再试一次，或者先回到首页。
      </Text>
      <View className="flex-row gap-3">
        <Button variant="secondary" onPress={() => void retry()}>
          <Text>重试</Text>
        </Button>
        <Button
          onPress={() => {
            router.replace("/");
            void retry();
          }}
        >
          <Text>回首页</Text>
        </Button>
      </View>
    </View>
  );
}

function PushNotificationBridge() {
  usePushNotifications();
  return null;
}

function AnalyticsBridge() {
  useAnalytics();
  return null;
}

function OfflineQueueBridge() {
  useOfflineCheckinFlush();
  return null;
}

export default function RootLayout() {
  const { scheme } = useIOSColors();
  useSilentUpdates();
  useEffect(() => {
    void applyStoredAppearance();
  }, []);
  const [fontLoaded, fontError] = useFonts({ [primitive.fontFamily.display]: require("../../assets/fonts/zhipanda-display.ttf"), ...HILL_FONTS });
  const ready = fontLoaded || fontError !== null;
  useEffect(() => {
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);
  if (!ready) return null;

  return (
    <QueryProvider>
      <SessionProvider>
        <PushNotificationBridge />
        <OfflineQueueBridge />
        <AnalyticsBridge />
        <ThemeProvider value={NAV_THEME[scheme]}>
          <StatusBar style={scheme === "dark" ? "light" : "dark"} />
          <Stack screenOptions={{ ...stackScreenOptions(scheme), headerLargeTitleEnabled: false }}>
            <Stack.Screen name="index" options={{ headerShown: false }} />
            <Stack.Screen name="pandas/[slug]/index" options={{ headerShown: false }} />
          </Stack>
          <OfflineBanner />
          <ConsentSheet />
          <PortalHost />
        </ThemeProvider>
      </SessionProvider>
    </QueryProvider>
  );
}
