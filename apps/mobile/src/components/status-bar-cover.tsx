import { Platform, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

/**
 * Android draws edge to edge under a see-through status bar. A screen with no navigation bar has
 * nothing over that strip, so its content would scroll through the clock. This covers the strip with
 * the page ground. On iOS a navigation bar does this; a page without one passes `ios`. The browser owns it on web.
 */
export function StatusBarCover({ ios = false }: { ios?: boolean }) {
  const { top } = useSafeAreaInsets();
  if (Platform.OS !== "android" && !(ios && Platform.OS === "ios")) return null;
  return <View pointerEvents="none" className="absolute inset-x-0 top-0 z-10 bg-background" style={{ height: top }} />;
}
