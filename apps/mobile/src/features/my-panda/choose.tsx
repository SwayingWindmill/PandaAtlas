import { View } from "react-native";

import { Text } from "@/components/ui/text";
import { Shelf } from "@/features/portraits/shelf";
import { type Panda, ageOf, byAge } from "@/features/roster/roster";
import { successHaptic } from "@/lib/haptics";

import { chooseMyPanda, useNow } from "./store";

/** Everyone there is to choose from. */
export function Choose({ pandas, onChosen }: { pandas: readonly Panda[]; onChosen?: () => void }) {
  const now = useNow();
  return (
    <View className="pb-6">
      <Text variant="display" accessibilityRole="header" className="px-gutter pt-2">先挑一只熊猫</Text>
      <Text className="px-gutter pt-2 pb-6 text-soft">以后每次打开，它都在首页等你。</Text>
      <Shelf
        pandas={byAge(pandas).map((panda) => ({ id: panda.id, slug: panda.slug, name: panda.name, detail: ageOf(panda, now) }))}
        onPress={(panda) => {
          successHaptic();
          chooseMyPanda(panda);
          onChosen?.();
        }}
      />
    </View>
  );
}
