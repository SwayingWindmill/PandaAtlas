import { useNetworkState } from "expo-network";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Text } from "@/components/ui/text";

/** Said while the phone has no connection: pages keep what they have loaded. */
export function OfflineBanner() {
  const network = useNetworkState();
  const insets = useSafeAreaInsets();
  if (network.isConnected !== false && network.isInternetReachable !== false) return null;
  return (
    <View pointerEvents="none" className="absolute inset-x-0 z-10 items-center" style={{ bottom: insets.bottom + 98 }}>
      <Text accessibilityRole="alert" accessibilityLiveRegion="polite" className="overflow-hidden rounded-pill bg-ink px-4 py-2 text-page">
        没连上网，先看已经读到的。
      </Text>
    </View>
  );
}
