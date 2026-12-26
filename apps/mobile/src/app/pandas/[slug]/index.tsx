import { useLocalSearchParams } from "expo-router";

import { PandaPage } from "@/features/pandas/panda-page";

export default function PandaScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  return <PandaPage key={slug} slug={slug} />;
}
