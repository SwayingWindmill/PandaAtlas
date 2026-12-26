import { router } from "expo-router";
import { Pressable, View } from "react-native";

import { Text } from "@/components/ui/text";

interface Named {
  id: string;
  slug: string;
  name: string;
  birthDate?: string | null;
}

const ACROSS = 4;
/** A longer name than this takes two places in its row. */
const FITS = 4;

const breadth = (name: string) => [...name].reduce((sum, letter) => sum + (letter.charCodeAt(0) < 256 ? 0.5 : 1), 0);

/** Pandas without a picture, in columns. Those who share a name also say when they were born. */
export function Names({ pandas }: { pandas: readonly Named[] }) {
  const shared = new Set(pandas.map(({ name }) => name).filter((name, index, all) => all.indexOf(name) !== index));
  return (
    <View className="flex-row flex-wrap">
      {pandas.map(({ id, slug, name, birthDate }) => {
        const born = shared.has(name) && birthDate ? `${birthDate.slice(0, 4)} 年生` : null;
        return (
          <Pressable
            key={id}
            role="link"
            accessibilityLabel={born ? `${name}，${born}` : name}
            onPress={() => router.push({ pathname: "/pandas/[slug]", params: { slug } })}
            className="min-h-12 justify-center pr-2 active:opacity-60"
            style={{ width: `${(breadth(name) > FITS ? 200 : 100) / ACROSS}%` }}
          >
            <Text className="font-strong" numberOfLines={1}>{name}</Text>
            {born ? <Text variant="label" className="text-soft">{born}</Text> : null}
          </Pressable>
        );
      })}
    </View>
  );
}
