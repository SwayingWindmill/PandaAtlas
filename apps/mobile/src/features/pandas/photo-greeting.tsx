import { View, useWindowDimensions } from "react-native";

import { Icon } from "@/components/icons";
import { Text } from "@/components/ui/text";
import { ON_PHOTO } from "@/design/colors";
import { PAGE_WIDTH, nameSize } from "@/features/portraits/hero";
import { PhotoCredit } from "@/features/portraits/panda-photo";
import type { Panda } from "@/features/roster/roster";

import { figuresOf } from "./figures";

const NAME = 84;
const white = { color: ON_PHOTO.ink };

/** The words at the foot of a panda's photo that fills the top of its page. */
export function PhotoGreeting({ id, name, line, panda, now }: { id?: string; name: string; line?: string | null; panda?: Pick<Panda, "birthDate" | "home"> | null; now: Date }) {
  const window = useWindowDimensions();
  const width = Math.min(window.width, PAGE_WIDTH);
  const size = nameSize(name, width, NAME);
  const figures = panda ? figuresOf(panda, now) : [];
  return (
    <View className="justify-end px-gutter pb-5" style={{ height: Math.min(width * 1.12, window.height * 0.56) }}>
      <Text role="heading" aria-level={1} accessibilityRole="header" numberOfLines={1} className="font-display" style={[white, { fontSize: size, lineHeight: size * 1.16 }]}>{name}</Text>
      {line ? <Text className="tabular-nums" style={white}>{line}</Text> : null}
      {figures.length > 0 ? (
        <View className="flex-row flex-wrap gap-x-7 gap-y-1 pt-3">
          {figures.map(({ icon, value, words }) => (
            <View key={words} className="flex-row items-center gap-2" accessible accessibilityLabel={`${words}${value}`}>
              <Icon name={icon} size={24} color={ON_PHOTO.ink} />
              <Text variant="footnote" className="tabular-nums" style={white}>{`${words} ${value}`}</Text>
            </View>
          ))}
        </View>
      ) : null}
      {id ? <PhotoCredit id={id} /> : null}
    </View>
  );
}
