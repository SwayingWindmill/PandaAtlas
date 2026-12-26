import { Linking, Platform } from "react-native";

/** Opens the phone's own map at a place. */
export function showOnMap(name: string, { lat, lng }: { lat: number; lng: number }) {
  const label = encodeURIComponent(name);
  void Linking.openURL(
    Platform.select({
      ios: `maps:?q=${label}&ll=${lat},${lng}`,
      android: `geo:${lat},${lng}?q=${lat},${lng}(${label})`,
      default: `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=15/${lat}/${lng}`,
    }),
  );
}
