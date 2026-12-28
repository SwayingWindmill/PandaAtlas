import { useLocalSearchParams } from "expo-router";

import { PlacePage } from "@/features/institutions/place-page";

export default function InstitutionScreen() {
  const { slug, site } = useLocalSearchParams<{ slug: string; site?: string }>();
  return <PlacePage key={`${slug} ${site}`} slug={slug} site={site} />;
}
