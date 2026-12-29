import { AccessoryWidgetBackground, Button, HStack, Image, Text, VStack, ZStack } from "@expo/ui/swift-ui";
import { accessibilityLabel, aspectRatio, buttonStyle, containerBackground, contentShape, font, frame, lineLimit, minimumScaleFactor, renderingMode, resizable, shapes, widgetAccentedRenderingMode, widgetURL } from "@expo/ui/swift-ui/modifiers";
import { type Widget, type WidgetEnvironment, createWidget } from "expo-widgets";

import type { CountProps, TileProps } from "./tile";

// These run on their own, outside the app: they can use nothing from around them.
const tile = (props: TileProps, { widgetFamily }: WidgetEnvironment) => {
  "widget";
  const shown = props.frames[0];
  if (!shown) {
    return (
      <VStack modifiers={[containerBackground("black", "widget"), widgetURL("zhipanda://widgets")]}>
        <Text modifiers={[font({ size: 16, weight: "bold", design: "rounded" })]}>打开吱熊猫</Text>
      </VStack>
    );
  }
  const { asks, files, said, words } = shown;
  if (widgetFamily === "accessoryInline") return <Text modifiers={[widgetURL(shown.to)]}>{words ? words.join("") : said}</Text>;
  if (widgetFamily === "accessoryRectangular") {
    return (
      <VStack alignment="leading" modifiers={[containerBackground("transparent", "widget"), widgetURL(shown.to), frame({ maxWidth: 2000, maxHeight: 2000, alignment: "leading" })]}>
        <Text modifiers={[font({ size: 15, weight: "bold", design: "rounded" }), lineLimit(1), minimumScaleFactor(0.7)]}>{words ? words[0] : said}</Text>
        <Text modifiers={[font({ size: 27, weight: "heavy", design: "rounded" }), lineLimit(1), minimumScaleFactor(0.5)]}>{words ? words[1] : ""}</Text>
      </VStack>
    );
  }
  const size = widgetFamily === "systemLarge" ? "large" : widgetFamily === "systemSmall" ? "small" : "medium";
  const picked = (asks && props.picks[asks.day]) ?? [];
  const right = asks !== undefined && picked.includes(asks.right);
  const file = files[size + (right ? "Right" : [...picked].sort().join(""))] ?? files[size]!;
  const asking = asks !== undefined && size === "medium" && !right;
  const to = !asks ? shown.to : right ? `zhipanda://pandas/${asks.slug}` : `zhipanda://guess?who=${asks.slug}`;
  const all = frame({ maxWidth: 2000, maxHeight: 2000 });
  return (
    <ZStack modifiers={[containerBackground("black", "widget"), widgetURL(to)]}>
      <Image uiImage={file} modifiers={[resizable(), widgetAccentedRenderingMode("desaturated"), aspectRatio({ contentMode: "fill" }), accessibilityLabel(right ? `答对了，是${asks.name}` : said)]} />
      {asking ? (
        <HStack spacing={0}>
          {[0, 1, 2].map((index) => (
            <Button
              key={index}
              modifiers={[buttonStyle("plain"), all, accessibilityLabel(`第 ${index + 1} 张照片${picked.includes(index) ? "，不是它" : ""}`)]}
              onPress={() => ({ picks: { [asks.day]: [...picked.filter((one) => one !== index), index] } })}
            >
              <Text modifiers={[all, contentShape(shapes.rectangle())]}> </Text>
            </Button>
          ))}
        </HStack>
      ) : null}
    </ZStack>
  );
};

const count = ({ known, eyes }: CountProps) => {
  "widget";
  return (
    <ZStack modifiers={[containerBackground("transparent", "widget"), widgetURL("zhipanda://faces"), accessibilityLabel(`认识 ${known} 只熊猫`)]}>
      <AccessoryWidgetBackground />
      <VStack spacing={1}>
        {eyes ? <Image uiImage={eyes} modifiers={[renderingMode("template"), resizable(), aspectRatio({ contentMode: "fit" }), frame({ width: 40, height: 23 })]} /> : null}
        <Text modifiers={[font({ size: 14, weight: "heavy", design: "rounded" }), minimumScaleFactor(0.7)]}>{`认识 ${known}`}</Text>
      </VStack>
    </ZStack>
  );
};

// The width and the picture for an empty widget are only for Android, and the size comes with the family.
const none: TileProps = { frames: [], picks: {}, width: 0, empty: "", size: "medium" };

export const TILES: Readonly<Record<string, Widget<TileProps>>> = {
  MyPanda: createWidget<TileProps>("MyPanda", tile, none),
  WhoIsUp: createWidget<TileProps>("WhoIsUp", tile, none),
  DailyFace: createWidget<TileProps>("DailyFace", tile, none),
};
export const COUNT: Widget<CountProps> | null = createWidget<CountProps>("KnownFaces", count, { known: 0, eyes: "" });
export const HAS_WIDGETS = true;
