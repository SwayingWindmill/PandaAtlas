import { useState } from "react";
import { View } from "react-native";

import { Text } from "@/components/ui/text";
import { Band, Title, Words } from "@/components/words";
import { ROOM } from "@/design/colors";
import { Names } from "@/features/faces/guess";
import { facesOf, optionsFor } from "@/features/faces/round";
import { PhotoCredit, Round } from "@/features/portraits/panda-photo";
import type { Panda } from "@/features/roster/roster";

const NAMES = 3;

/** Three who live there, to be known before one stands in front of them. `others` fill up the names where fewer live there. */
export function PlaceQuiz({ here, others, day }: { here: readonly Panda[]; others: readonly Panda[]; day: string }) {
  const [round, setRound] = useState(0);
  const [at, setAt] = useState(0);
  const [told, setTold] = useState(false);
  const [missed, setMissed] = useState<ReadonlySet<string>>(new Set());
  const faces = facesOf(day, round, here);
  const answer = faces[at];
  if (!answer) return null;
  const last = at === faces.length - 1;
  const known = faces.length - faces.filter(({ id }) => missed.has(id)).length;
  const again = () => {
    setRound(round + 1);
    setAt(0);
    setTold(false);
    setMissed(new Set());
  };
  const next = () => {
    setAt(at + 1);
    setTold(false);
  };
  const ending = known === faces.length ? "，都认得，可以出发了" : known > 0 ? `，一次就认对 ${known} 只` : "，多认几次就熟了";
  return (
    <Band dark style={{ backgroundColor: ROOM.flat, backgroundImage: ROOM.lit }}>
      <Title>去之前，先认认它们</Title>
      <Text className="pt-1.5">到了那里没有名牌也不怕。</Text>
      <View className="items-center pt-7 pb-4" accessible accessibilityLabel={told ? `${answer.name}的脸` : "一张熊猫脸"}>
        <Round key={answer.id} panda={answer} size={214} ring={8} close={0.86} secret={!told} />
      </View>
      <View accessibilityLiveRegion="polite" className="min-h-14 items-center">
        <Text variant="figure" className="text-center">{told ? `对，是${answer.name}${last ? ending : ""}` : faces.length > 1 ? `第 ${at + 1} 只，它是谁？` : "它是谁？"}</Text>
        {told ? <PhotoCredit panda={answer} /> : null}
      </View>
      <View className="pt-2">
        {told ? (
          last && here.length <= faces.length ? null : <Words main wide label={last ? "再认几只" : "下一只"} onPress={last ? again : next} />
        ) : (
          <View className="-mx-1.5"><Names key={answer.id} answer={answer} options={optionsFor(answer, here.length < NAMES ? others : here, day, NAMES)} onWrong={() => setMissed(new Set([...missed, answer.id]))} onRight={() => setTold(true)} /></View>
        )}
      </View>
    </Band>
  );
}
