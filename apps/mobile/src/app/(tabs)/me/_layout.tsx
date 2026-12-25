import { Stack } from "expo-router";

/** 我 opens on a dark stage that runs under the status bar, so it has no bar on any platform. */
export default function MeLayout() {
  return <Stack screenOptions={{ headerShown: false, title: "我" }} />;
}
