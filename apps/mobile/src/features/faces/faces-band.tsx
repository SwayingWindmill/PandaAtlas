import { router } from "expo-router";
import { useState } from "react";
import { Pressable, View, useWindowDimensions } from "react-native";

import { Text } from "@/components/ui/text";
import { Band, Words } from "@/components/words";
import { ON_PHOTO, ROOM } from "@/design/colors";
import { PAGE_WIDTH } from "@/features/portraits/cover";
import { PhotoCredit, Round } from "@/features/portraits/panda-photo";
import type { Panda } from "@/features/roster/roster";

import { Names } from "./guess";
import { facesOf, optionsFor } from "./round";

const NAMES = 3;

/** One face to be told right here; there is more in 认脸. */
export function FacesBand({ pandas, day }: { pandas: readonly Panda[]; day: string }) {
  const [told, setTold] = useState(false);
  const { width } = useWindowDimensions();
  const answer = facesOf(day, 0, pandas)[0];
  if (!answer || pandas.length < NAMES) return null;
  return (
    <Band style={{ backgroundColor: ROOM.flat, backgroundImage: ROOM.lit }}>
      <Pressable
        role={told ? "link" : undefined}
        accessible={told}
        disabled={!told}
        accessibilityLabel={told ? answer.name : undefined}
        onPress={() => router.push({ pathname: "/pandas/[slug]", params: { slug: answer.slug } })}
        className="items-center pb-7"
      >
        <Round panda={answer} size={Math.min(width, PAGE_WIDTH) * 0.8} ring={12} close={0.86} secret={!told} />
      </Pressable>
      <Text variant="heading" accessibilityRole="header" style={{ color: ON_PHOTO.ink }}>{told ? `猜对了，是${answer.name}` : "它是谁？"}</Text>
      {told ? <PhotoCredit panda={answer} /> : null}
      <View className="h-4" />
      {told ? <Words main wide label="再认几只" onPress={() => router.push("/guess")} /> : <Names answer={answer} options={optionsFor(answer, pandas, day, NAMES)} onRight={() => setTold(true)} />}
    </Band>
  );
}
