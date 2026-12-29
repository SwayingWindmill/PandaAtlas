import { useLocalSearchParams } from "expo-router";

import { LivePage } from "@/features/live/live-page";

export default function LiveScreen() {
  const { at } = useLocalSearchParams<{ at?: string }>();
  return <LivePage key={at} asked={at} />;
}
