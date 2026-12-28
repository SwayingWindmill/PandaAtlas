import { Accuracy, getCurrentPositionAsync, getLastKnownPositionAsync, requestForegroundPermissionsAsync } from "expo-location";

const AN_HOUR = 3_600_000;

/** Roughly where the phone is, or null where the fan or the phone does not say. It is neither stored nor sent. */
export async function whereAmI(): Promise<{ latitude: number; longitude: number } | null> {
  try {
    const { granted } = await requestForegroundPermissionsAsync();
    if (!granted) return null;
    const { coords } = (await getLastKnownPositionAsync({ maxAge: AN_HOUR })) ?? (await getCurrentPositionAsync({ accuracy: Accuracy.Low }));
    return { latitude: coords.latitude, longitude: coords.longitude };
  } catch {
    return null;
  }
}
