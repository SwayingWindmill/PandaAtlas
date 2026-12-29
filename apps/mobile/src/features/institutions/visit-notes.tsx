import { View } from "react-native";

import { Icon, type IconName } from "@/components/icons";
import { Text } from "@/components/ui/text";

import type { Facility } from "./institutions";
import { inSentences } from "./visit";

const ICON = { best_time: "sun", finding_pandas: "eyes", good_to_know: "map", getting_there: "pin" } as const satisfies Record<Facility["tips"][number]["topic"], IconName>;
/** The few that say something with a sign of its own. */
const SIGNS: readonly [RegExp, IconName][] = [[/拍照|闪光灯/u, "camera"], [/轮休|闭馆|休园/u, "moon"], [/票|预约/u, "ticket"]];

function Note({ icon, text }: { icon: IconName; text: string }) {
  const { lead, rest } = inSentences(text);
  return (
    <View className="flex-row gap-3.5" accessible>
      <Icon name={icon} />
      <View className="min-w-0 flex-1">
        <Text selectable className={rest ? "font-strong" : undefined}>{lead}</Text>
        {rest ? <Text selectable className="text-soft">{rest}</Text> : null}
      </View>
    </View>
  );
}

function notesOf({ admission, pandaArea, tips }: Facility): { icon: IconName; text: string }[] {
  return [
    ...(admission ? [{ icon: "ticket" as const, text: admission }] : []),
    ...(pandaArea ? [{ icon: "panda" as const, text: `熊猫在${pandaArea}` }] : []),
    ...tips.filter(({ topic }) => topic !== "getting_there").map(({ topic, text }) => ({ icon: topic === "good_to_know" ? (SIGNS.find(([words]) => words.test(text))?.[1] ?? ICON[topic]) : ICON[topic], text })),
  ];
}

export const hasNotes = (facility: Facility) => notesOf(facility).length > 0;

/** What a visitor should know, one thing under the other. */
export function VisitNotes({ facility }: { facility: Facility }) {
  return hasNotes(facility) ? <View className="gap-4.5 pt-7">{notesOf(facility).map((note) => <Note key={note.text} {...note} />)}</View> : null;
}
