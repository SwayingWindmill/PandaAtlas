import { router } from "expo-router";
import { useState } from "react";
import { Pressable, View } from "react-native";

import { Text } from "@/components/ui/text";
import { Words } from "@/components/words";
import { ON_PHOTO } from "@/design/colors";

import { PhotoFrame } from "./panda-photo";

export interface OnWall {
  id: string;
  slug: string;
  name: string;
  detail?: string | null;
}

/** So many of a long list at once; the others for who asks. */
const FIRST = 12;

/** Pandas on their own photos, with the name written on each. */
export function PhotoWall({ pandas, across = 2, whole = false }: {
  pandas: readonly OnWall[];
  across?: 2 | 3;
  /** All of them at once, where the page itself brings them in as it is scrolled. */
  whole?: boolean;
}) {
  const [all, setAll] = useState(whole);
  // One more row is not worth a press.
  const shown = all || whole || pandas.length <= FIRST + across ? pandas : pandas.slice(0, FIRST);
  return (
    <View>
      <View className="-mx-1 flex-row flex-wrap">
        {shown.map(({ id, slug, name, detail }) => (
          <Pressable
            key={id}
            role="link"
            accessibilityLabel={detail ? `${name}，${detail}` : name}
            onPress={() => router.push({ pathname: "/pandas/[slug]", params: { slug } })}
            className="p-1 active:opacity-80"
            style={{ width: `${100 / across}%` }}
          >
            <PhotoFrame id={id} name={name} ratio={across === 2 ? 0.86 : 0.8} radius={across === 2 ? 20 : 16} words>
              <View className={across === 2 ? "px-3.5 pb-3" : "px-2.5 pb-2"}>
                <Text variant={across === 2 ? "headline" : "footnote"} role="none" className="font-strong" numberOfLines={1} style={{ color: ON_PHOTO.ink }}>{name}</Text>
                {detail ? <Text variant="label" numberOfLines={1} style={{ color: ON_PHOTO.ink, opacity: 0.86 }}>{detail}</Text> : null}
              </View>
            </PhotoFrame>
          </Pressable>
        ))}
      </View>
      {shown.length < pandas.length ? <Words label={`看全部 ${pandas.length} 只`} onPress={() => setAll(true)} /> : null}
    </View>
  );
}
