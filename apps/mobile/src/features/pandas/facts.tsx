import { dayOfLife, fullDate, likelyActivity, localDay, localTime } from "@zhipanda/my-panda";
import type { ReactNode } from "react";
import { View } from "react-native";

import { Icon, type IconName } from "@/components/icons";
import { Text } from "@/components/ui/text";
import { ON_PHOTO } from "@/design/colors";
import { DOING } from "@/features/roster/places";
import { type Panda, comingBirthdays } from "@/features/roster/roster";

function Fact({ icon, label, children }: { icon: IconName; label: string; children: ReactNode }) {
  return (
    <View className="flex-row items-center gap-2.5" accessible>
      <Icon name={icon} size={23} color={ON_PHOTO.ink} />
      <Text variant="footnote" numberOfLines={1} style={{ color: ON_PHOTO.ink, opacity: 0.8, width: 86 }}>{label}</Text>
      <Text variant="figure" className="min-w-0 flex-1 tabular-nums" style={{ color: ON_PHOTO.ink }}>{children}</Text>
    </View>
  );
}

/** What is true of a panda today, on its photo: how long it has been here, its next birthday, and what it is likely doing. */
export function Facts({ panda, now, brief = false }: {
  panda: Pick<Panda, "id" | "slug" | "name" | "birthDate" | "home">;
  now: Date;
  /** It has news to tell too: without how long it has been here. */
  brief?: boolean;
}) {
  const { home } = panda;
  const born = fullDate(panda.birthDate);
  const next = comingBirthdays([{ ...panda, hasFullBleedCover: false }], now)[0];
  const time = home?.timeZone ? localTime(now, home.timeZone) : null;
  return (
    <View className="gap-1.5">
      {born && !brief ? <Fact icon="sun" label="来到世上">{`第 ${dayOfLife(born, localDay(now, home?.timeZone ?? "Asia/Shanghai")).toLocaleString("en-US")} 天`}</Fact> : null}
      {next ? <Fact icon="cake" label="下个生日">{next.left === 0 ? `就是今天，${next.age} 岁了` : `还有 ${next.left} 天`}</Fact> : null}
      {time ? <Fact icon="pin" label="它那里">{`${time} ${DOING[likelyActivity(time)]}`}</Fact> : null}
    </View>
  );
}
