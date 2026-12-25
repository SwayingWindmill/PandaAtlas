import { Stack } from "expo-router";

/** 我的熊猫 opens on a photo that runs under the status bar, so it has no bar on any platform. */
export default function MyPandaLayout() {
  return <Stack screenOptions={{ headerShown: false, title: "我的熊猫" }} />;
}
