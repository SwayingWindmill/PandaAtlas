import { useNetworkState } from "expo-network";
import { useEffect, useState } from "react";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Text } from "@/components/ui/text";

/** Long enough to read. It lies over the page, on some pages over the main button. */
const SHOWN_MS = 6_000;

/** Said when the phone loses its connection: pages keep what they have loaded. */
export function OfflineBanner() {
  const network = useNetworkState();
  const offline = network.isConnected === false || network.isInternetReachable === false;
  return offline ? <Said /> : null;
}

function Said() {
  const insets = useSafeAreaInsets();
  const [over, setOver] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setOver(true), SHOWN_MS);
    return () => clearTimeout(timer);
  }, []);
  if (over) return null;
  return (
    <View pointerEvents="none" className="absolute inset-x-0 z-10 items-center" style={{ bottom: insets.bottom + 98 }}>
      <Text accessibilityRole="alert" accessibilityLiveRegion="polite" className="overflow-hidden rounded-pill bg-ink px-4 py-2 text-page">
        没连上网，先看已经读到的。
      </Text>
    </View>
  );
}
