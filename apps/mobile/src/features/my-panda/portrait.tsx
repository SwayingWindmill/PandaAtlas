import { DOUBT_WORDS, type Doubt, dateLabel, yearsOld } from "@zhipanda/my-panda";
import { View } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";

import { Icon } from "@/components/icon";
import { Cake, CalendarDays, type LucideIcon, MapPin } from "@/components/icons";
import { Text } from "@/components/ui/text";
import { semantic } from "@/design/tokens";

import type { PandaNow } from "./my-panda";

/** The photo runs into the ground at its foot, where the name sits, and at its head when something stands over it. */
export function PhotoFade({ id, ground, top }: { id: string; ground: string; top: boolean }) {
  return (
    <Svg aria-hidden pointerEvents="none" style={{ position: "absolute", inset: 0 }} width="100%" height="100%" preserveAspectRatio="none">
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={top ? ground : semantic.scrim.color} stopOpacity={top ? 1 : 0.45} />
          <Stop offset="0.18" stopColor={top ? ground : semantic.scrim.color} stopOpacity={0} />
          <Stop offset="0.55" stopColor={ground} stopOpacity={0} />
          <Stop offset="0.99" stopColor={ground} stopOpacity={1} />
        </LinearGradient>
      </Defs>
      <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id})`} />
    </Svg>
  );
}

/** "（待确认）" after what is not settled, nothing after the rest. */
export function doubtText(doubt: Doubt): string {
  return doubt ? `（${DOUBT_WORDS.zh[doubt]}）` : "";
}

function Fact({ icon, label, value, note }: { icon: LucideIcon; label: string; value: string; note?: string }) {
  return (
    <View className="flex-row items-baseline gap-row" accessible accessibilityLabel={[label, value, note].filter(Boolean).join("，")}>
      <View className="flex-row items-center gap-1.5" style={{ minWidth: 104 }}>
        <Icon icon={icon} size="footnote" tone="onMedia" strokeWidth={2} />
        <Text variant="subheadline" className="text-on-media">
          {label}
        </Text>
      </View>
      <View className="min-w-0 flex-1 flex-row flex-wrap items-baseline gap-x-row">
        <Text variant="stat" className="text-on-media">
          {value}
        </Text>
        {note ? (
          <Text variant="subheadline" className="text-on-media">
            {note}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

/** How a living panda is right now, or the days a panda came and went. */
export function PandaFacts({
  now: { age, clock },
  city,
  birthDate,
  birthDoubt = null,
  deathDate,
  doubt = null,
}: {
  now: PandaNow;
  /** Named beside the clock where it is known, "成都现在". */
  city: string | null;
  birthDate: string | null;
  birthDoubt?: Doubt;
  /** Null for a panda not known to have died, "unknown" when only the day is missing. */
  deathDate: string | null;
  /** How sure it is that the panda is alive, or has died. */
  doubt?: Doubt;
}) {
  if (!age && !clock && !deathDate && !doubt) return null;
  return (
    <View className="gap-1.5">
      {age ? (
        <>
          <Fact icon={CalendarDays} label="来到世上" value={`第 ${age.days.toLocaleString("en-US")} 天`} note={`${age.years} 岁`} />
          <Fact icon={Cake} label="下个生日" value={age.untilBirthday ? `还有 ${age.untilBirthday} 天` : "就是今天"} note={birthDate ? `${dateLabel(birthDate, "day", "zh", false)}${doubtText(birthDoubt)}` : undefined} />
        </>
      ) : null}
      {clock ? (
        <Fact
          icon={MapPin}
          label={city ? `${city}现在` : "当地现在"}
          value={clock.time}
          note={[clock.dark === null ? null : clock.dark ? "天黑了" : "天亮着", clock.doing].filter(Boolean).join("，")}
        />
      ) : null}
      {deathDate ? (
        <>
          {birthDate ? <Fact icon={Cake} label="出生" value={dateLabel(birthDate, "day", "zh")} note={doubtText(birthDoubt) || undefined} /> : null}
          {deathDate === "unknown" ? (
            <Text variant="body" className="text-on-media">
              {`已离世${doubtText(doubt)}`}
            </Text>
          ) : (
            <Fact
              icon={CalendarDays}
              label="离世"
              value={dateLabel(deathDate, "day", "zh")}
              note={[birthDate ? `${yearsOld(birthDate, Date.parse(deathDate))} 岁` : null, doubtText(doubt)].filter(Boolean).join("") || undefined}
            />
          )}
        </>
      ) : doubt ? (
        <Text variant="body" className="text-on-media">
          {`健在${doubtText(doubt)}`}
        </Text>
      ) : null}
    </View>
  );
}
