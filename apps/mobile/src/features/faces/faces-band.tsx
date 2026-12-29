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
import { ROUND, facesOf, optionsFor } from "./round";
import { countFace, useFoundToday } from "./today";

const NAMES = 3;

/** One face of the day to be told right here; the others wait in 认脸. */
export function FacesBand({ pandas, day }: { pandas: readonly Panda[]; day: string }) {
  const found = useFoundToday();
  const [told, setTold] = useState<Panda | null>(null);
  const { width } = useWindowDimensions();
  if (found === null || pandas.length < ROUND) return null;
  const done = found > 0 && found % ROUND === 0;
  // Once all are told, the last of them stays: the next one would be given away.
  const at = done ? found - 1 : found;
  const answer = told ?? facesOf(day, Math.floor(at / ROUND), pandas)[at % ROUND]!;
  const white = { color: ON_PHOTO.ink };
  const face = Math.min(width, PAGE_WIDTH) * 0.8;
  const open = !told && !done;
  return (
    <Band style={{ backgroundColor: ROOM.flat, backgroundImage: ROOM.lit }}>
      <Pressable
        role={told ? "link" : undefined}
        accessible={Boolean(told)}
        disabled={!told}
        accessibilityLabel={told?.name}
        onPress={() => router.push({ pathname: "/pandas/[slug]", params: { slug: answer.slug } })}
        className="items-center pb-7"
      >
        <Round key={answer.id} panda={answer} size={face} ring={12} close={0.86} secret={open} />
      </Pressable>
      <Text variant="heading" accessibilityRole="header" style={white}>
        {told ? `猜对了，是${told.name}` : done ? "今天的三只都认出来了" : "它是谁？"}
      </Text>
      {open ? null : <PhotoCredit panda={answer} />}
      <View className="h-4" />
      {open ? <Names key={answer.id} answer={answer} options={optionsFor(answer, pandas, day, NAMES)} onRight={() => { setTold(answer); void countFace(day); }} /> : <Words main wide label={done ? "再认三只" : "认下一只"} onPress={() => { setTold(null); router.navigate("/faces"); }} />}
    </Band>
  );
}
