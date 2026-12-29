import { Accuracy, getCurrentPositionAsync, getLastKnownPositionAsync, requestForegroundPermissionsAsync } from "expo-location";

const AN_HOUR = 3_600_000;
/** Indoors, or without a network, a phone may look for its place for ever. */
const PATIENCE = 12_000;

/** Roughly where the phone is, or why that is not known. It is neither stored nor sent. */
export async function whereAmI(): Promise<{ latitude: number; longitude: number } | "refused" | "not found"> {
  try {
    const { granted } = await requestForegroundPermissionsAsync();
    if (!granted) return "refused";
    const found = (await getLastKnownPositionAsync({ maxAge: AN_HOUR })) ?? (await Promise.race([
      getCurrentPositionAsync({ accuracy: Accuracy.Low }),
      new Promise<null>((resolve) => setTimeout(resolve, PATIENCE, null)),
    ]));
    return found ? { latitude: found.coords.latitude, longitude: found.coords.longitude } : "not found";
  } catch {
    return "not found";
  }
}
