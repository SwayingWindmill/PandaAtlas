import "@/global.css";

import { PortalHost } from "@rn-primitives/portal";
import { useQuery } from "@tanstack/react-query";
import { useFonts } from "expo-font";
import { router, SplashScreen, Stack, type ErrorBoundaryProps } from "expo-router";
import { ThemeProvider } from "expo-router/react-navigation";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { View } from "react-native";

import { OfflineBanner } from "@/components/offline-banner";
import { useAnalytics } from "@/features/analytics/analytics";
import { ConsentSheet } from "@/features/analytics/consent-sheet";
import { Text } from "@/components/ui/text";
import { Words } from "@/components/words";
import { CHENGDU } from "@/design/sun";
import { sittersQueryOptions } from "@/features/hills/sitters";
import { useMyPanda } from "@/features/my-panda/store";
import { usePushNotifications } from "@/features/notifications/push";
import { SessionProvider } from "@/features/session/session";
import { useOfflineCheckinFlush } from "@/features/visits/offline-checkin-queue";
import { installGlobalErrorReporting, reportError } from "@/lib/error-reporting";
import { HILL_FONTS } from "@/design/hill-type";
import { QueryProvider } from "@/lib/query-provider";
import { useSilentUpdates } from "@/lib/ota";
import { useLightOf } from "@/lib/theme";

installGlobalErrorReporting();
// Until the fonts are in, titles would show in the system face and then jump.
void SplashScreen.preventAutoHideAsync();

// Expo Router renders this in place of the whole app when a screen throws while rendering. It sits
// outside the providers above, so it uses nothing from them.
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  useEffect(() => {
    reportError(error, "error-boundary");
  }, [error]);

  return (
    <View className="flex-1 justify-center gap-6 bg-background px-gutter">
      <Text variant="display">这一页摔了一跤</Text>
      <Text>我们已经知道了。</Text>
      <View className="gap-1">
        <Words
          main
          label="回到山坡上"
          onPress={() => {
            router.replace("/");
            void retry();
          }}
        />
        <Words label="再试一次" onPress={() => void retry()} />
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

/** The pages lie in the light over the home of the fan's own panda. */
function Pages() {
  const mine = useMyPanda()?.panda?.id;
  const { data: sitters } = useQuery(sittersQueryOptions());
  const home = sitters?.find((sitter) => sitter.id === mine)?.home;
  const { night, navigation } = useLightOf(home ?? CHENGDU);
  return (
    <ThemeProvider value={navigation}>
      <StatusBar style={night ? "light" : "dark"} />
      <Stack screenOptions={{ headerShown: false }} />
      <OfflineBanner />
      <ConsentSheet />
      <PortalHost />
    </ThemeProvider>
  );
}

export default function RootLayout() {
  useSilentUpdates();
  const [fontLoaded, fontError] = useFonts(HILL_FONTS);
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
        <Pages />
      </SessionProvider>
    </QueryProvider>
  );
}
