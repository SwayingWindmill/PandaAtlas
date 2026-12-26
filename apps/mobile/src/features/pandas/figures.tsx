import { dayOfLife, daysUntilBirthday, fullDate, localDay, yearsOld } from "@zhipanda/my-panda";
import { View } from "react-native";

import { Icon, type IconName } from "@/components/icons";
import { Text } from "@/components/ui/text";
import type { Panda } from "@/features/roster/roster";

export function figuresOf({ birthDate, home }: Pick<Panda, "birthDate" | "home">, now: Date): { icon: IconName; value: string; words: string }[] {
  const born = fullDate(birthDate);
  if (!born) return [];
  const today = localDay(now, home?.timeZone ?? "Asia/Shanghai");
  const left = daysUntilBirthday(born, today);
  const age = yearsOld(born, today + left * 86_400_000);
  const lived = { icon: "sun", value: `${dayOfLife(born, today).toLocaleString("en")} 天`, words: "来到世上" } as const;
  if (left === 0) return age > 0 ? [lived, { icon: "cake", value: `${age} 岁`, words: "今天过生日" }] : [{ icon: "sun", value: "今天", words: "来到世上" }];
  return [lived, { icon: "cake", value: `${left} 天`, words: `后满 ${age} 岁` }];
}

/** How long it has been here, and how long until its birthday: only where the day it was born is known. */
export function Figures({ panda, now }: { panda: Pick<Panda, "birthDate" | "home">; now: Date }) {
  const figures = figuresOf(panda, now);
  if (figures.length === 0) return null;
  return (
    <View className="flex-row px-gutter">
      {figures.map(({ icon, value, words }) => (
        <View key={words} className="flex-1 flex-row items-center gap-2.5" accessible accessibilityLabel={`${words}${value}`}>
          <Icon name={icon} size={30} />
          <View>
            <Text variant="headline" role="none" className="tabular-nums">{value}</Text>
            <Text variant="label">{words}</Text>
          </View>
        </View>
      ))}
    </View>
  );
}
