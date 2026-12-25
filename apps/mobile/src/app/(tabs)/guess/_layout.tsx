import { Stack } from "expo-router";

/** 认脸 opens on a dark stage under the status bar, so it has no bar on any platform. */
export default function FacesLayout() {
  return <Stack screenOptions={{ headerShown: false, title: "认脸" }} />;
}
