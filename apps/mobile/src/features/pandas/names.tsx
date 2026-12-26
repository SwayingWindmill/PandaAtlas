import { router } from "expo-router";
import { useState } from "react";
import { Pressable, View } from "react-native";

import { Text } from "@/components/ui/text";
import { Words } from "@/components/words";
import { useNow } from "@/features/my-panda/store";
import { DrawnFace } from "@/features/portraits/drawn-face";
import { ageOf } from "@/features/roster/roster";

interface Named {
  id: string;
  slug: string;
  name: string;
  birthDate?: string | null;
  home?: { name: string } | null;
  /** Said instead of its age and home, of one that has neither any more. */
  about?: string | null;
}

/** So many at once; the others for who asks. */
const FIRST = 12;

/** Pandas nobody has painted yet: an empty face, the name, and what tells apart those who share it. */
export function Names({ pandas }: { pandas: readonly Named[] }) {
  const now = useNow();
  const [all, setAll] = useState(false);
  // One more line is not worth a press.
  const shown = all || pandas.length <= FIRST + 2 ? pandas : pandas.slice(0, FIRST);
  return (
    <View>
      <View className="-mx-1 flex-row flex-wrap">
        {shown.map(({ id, slug, name, birthDate = null, home, about }) => {
          const age = ageOf({ birthDate, home: null }, now);
          const detail = about ?? [age, home?.name].filter(Boolean).join("，");
          return (
            <Pressable
              key={id}
              role="link"
              accessibilityLabel={detail ? `${name}，${detail}` : name}
              onPress={() => router.push({ pathname: "/pandas/[slug]", params: { slug } })}
              className="w-1/2 p-1 active:opacity-60"
            >
              <View className="min-h-16 flex-row items-center gap-2.5 bg-ground px-3 py-2" style={{ borderRadius: 18, borderCurve: "continuous" }}>
                <DrawnFace width={40} />
                <View className="min-w-0 flex-1">
                  <View className="flex-row items-baseline gap-1.5">
                    <Text className="shrink font-strong" numberOfLines={1}>{name}</Text>
                    {age && home ? <Text variant="label" className="shrink-0 text-soft">{age}</Text> : null}
                  </View>
                  {detail ? <Text variant="label" className="text-soft" numberOfLines={about ? 2 : 1}>{about ?? home?.name ?? age}</Text> : null}
                </View>
              </View>
            </Pressable>
          );
        })}
      </View>
      {shown.length < pandas.length ? <Words label={`看全部 ${pandas.length} 只`} onPress={() => setAll(true)} /> : null}
    </View>
  );
}
