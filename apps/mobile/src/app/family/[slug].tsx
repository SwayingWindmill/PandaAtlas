import { useLocalSearchParams } from "expo-router";

import { FamilyPage } from "@/features/family/family-page";

export default function FamilyScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  return <FamilyPage key={slug} slug={slug} />;
}
