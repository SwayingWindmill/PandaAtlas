import { useLocalSearchParams } from "expo-router";

import { PlacePage } from "@/features/institutions/place-page";

export default function InstitutionScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  return <PlacePage key={slug} slug={slug} />;
}
