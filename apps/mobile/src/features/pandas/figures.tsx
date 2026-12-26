import { dayOfLife, daysUntilBirthday, fullDate, localDay, yearsOld } from "@zhipanda/my-panda";
import { View } from "react-native";

import { Band } from "@/components/band";
import { Text } from "@/components/ui/text";
import type { Panda } from "@/features/roster/roster";

function figuresOf({ birthDate, home }: Pick<Panda, "birthDate" | "home">, now: Date): { value: string; words: string }[] {
  const born = fullDate(birthDate);
  if (!born) return [];
  const today = localDay(now, home?.timeZone ?? "Asia/Shanghai");
  const left = daysUntilBirthday(born, today);
  const age = yearsOld(born, today + left * 86_400_000);
  const lived = { value: `${dayOfLife(born, today).toLocaleString("en")} 天`, words: "来到世上" };
  if (left === 0) return age > 0 ? [lived, { value: `${age} 岁`, words: "今天过生日" }] : [{ value: "今天", words: "来到世上" }];
  return [lived, { value: `${left} 天`, words: `后满 ${age} 岁` }];
}

/** How long it has been here, and how long until its birthday: only where the day it was born is known. */
export function Figures({ panda, now }: { panda: Pick<Panda, "birthDate" | "home">; now: Date }) {
  const figures = figuresOf(panda, now);
  return (
    <Band className="flex-row px-gutter pb-5" style={{ minHeight: 12 }}>
      {figures.map(({ value, words }) => (
        <View key={words} className="flex-1" accessible accessibilityLabel={`${words}${value}`}>
          <Text variant="title" role="none" className="tabular-nums">{value}</Text>
          <Text variant="footnote" className="text-soft">{words}</Text>
        </View>
      ))}
    </Band>
  );
}
