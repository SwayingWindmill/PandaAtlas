import { likelyActivity, localTime } from "@zhipanda/my-panda";
import { shuffled } from "@zhipanda/my-panda/questions";
import { router } from "expo-router";
import { Pressable, View } from "react-native";

import { Text } from "@/components/ui/text";
import { Band } from "@/components/words";
import { Round } from "@/features/portraits/panda-photo";
import { type Home, type Panda, hasFace } from "@/features/roster/roster";
import { DOING } from "@/features/roster/places";

/** The city says where on earth it is; the name of a zoo often does not. */
const CITY: Readonly<Record<string, string>> = {
  "adelaide-zoo": "阿德莱德",
  "berlin-zoo": "柏林",
  "chengdu-research-base": "成都",
  "moscow-zoo": "莫斯科",
  "ouwehands-dierenpark": "荷兰雷嫩",
  "river-wonders": "新加坡",
  "san-diego-zoo": "圣迭戈",
  "smithsonian-national-zoo": "华盛顿",
  "taipei-zoo": "台北",
  "tiergarten-schonbrunn": "维也纳",
  "zoo-aquarium-madrid": "马德里",
  "zoo-negara": "吉隆坡",
};
const SHOWN = 3;

type Told = { panda: Panda; home: Home; time: string };

/** One panda per clock, those awake first, so that something is always going on. */
export function rightNow(roster: readonly Panda[], now: Date, day: string): Told[] {
  const clocks = new Map<string, Told>();
  for (const panda of shuffled(roster.filter(hasFace), day)) {
    const { home } = panda;
    if (home?.timeZone && !clocks.has(home.timeZone)) clocks.set(home.timeZone, { panda, home, time: localTime(now, home.timeZone) });
  }
  const asleep = ({ time }: Told) => Number(likelyActivity(time) === "resting");
  return [...clocks.values()].sort((a, b) => asleep(a) - asleep(b)).slice(0, SHOWN);
}

/** What pandas around the world are likely doing, said in whole sentences, with their faces in them. */
export function RightNow({ roster, now, day }: { roster: readonly Panda[]; now: Date; day: string }) {
  const told = rightNow(roster, now, day);
  if (told.length === 0) return null;
  return (
    <Band>
      <View className="gap-5">
        {told.map(({ panda, home, time }) => {
          const activity = likelyActivity(time);
          const place = CITY[home.slug] ?? home.name;
          return (
            <Pressable
              key={panda.id}
              role="link"
              accessibilityLabel={`${place}现在 ${time}，${panda.name}${DOING[activity]}`}
              onPress={() => router.push({ pathname: "/pandas/[slug]", params: { slug: panda.slug } })}
              className="flex-row flex-wrap items-center active:opacity-70"
            >
              <Text variant="telling" role="none" className="tabular-nums">{`${place}现在 ${time}，`}</Text>
              <View className="flex-row items-center gap-1.5 pr-1">
                <Round panda={panda} size={44} asleep={activity === "resting"} />
                <Text variant="telling" role="none">{panda.name}</Text>
              </View>
              <Text variant="telling" role="none" className={activity === "resting" ? "text-soft" : undefined}>{`${DOING[activity]}。`}</Text>
            </Pressable>
          );
        })}
      </View>
    </Band>
  );
}
