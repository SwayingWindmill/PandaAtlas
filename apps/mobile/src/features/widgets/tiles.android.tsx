import { Box, Image, Row, Text } from "@expo/ui/jetpack-compose";
import { clickable, fillMaxHeight, fillMaxSize, openURL, width } from "@expo/ui/jetpack-compose/modifiers";
import { type Widget, createWidget } from "expo-widgets";

import type { CountProps, TileProps } from "./tile";

// It runs on its own, outside the app, every half hour and whenever it is given something new: it can use nothing from around it.
const tile = (props: TileProps) => {
  "widget";
  const begun = props.frames.filter(({ at }) => at <= Date.now());
  const frame = begun[begun.length - 1] ?? props.frames[0];
  if (!frame) {
    return (
      <Box modifiers={[fillMaxSize(), openURL("zhipanda://widgets")]}>
        <Image source={{ uri: props.empty }} contentScale="crop" contentDescription="点一下，打开吱熊猫" modifiers={[fillMaxSize()]} />
      </Box>
    );
  }
  const { asks, files } = frame;
  const picked = (asks && props.picks[asks.day]) ?? [];
  const right = asks !== undefined && picked.includes(asks.right);
  const file = files[props.size + (right ? "Right" : [...picked].sort().join(""))] ?? files[props.size]!;
  const asking = asks !== undefined && props.size === "medium" && !right;
  const to = !asks ? frame.to : right ? `zhipanda://pandas/${asks.slug}` : `zhipanda://guess?who=${asks.slug}`;
  return (
    <Box modifiers={asking ? [fillMaxSize()] : [fillMaxSize(), openURL(to)]}>
      <Image source={{ uri: file }} contentScale="crop" contentDescription={right ? `答对了，是${asks.name}` : frame.said} modifiers={[fillMaxSize()]} />
      {asking ? (
        <Row modifiers={[fillMaxSize()]}>
          {[0, 1, 2].map((index) => (
            <Box key={index} modifiers={[width(props.width / 3), fillMaxHeight(), clickable(() => ({ picks: { [asks.day]: [...picked.filter((one) => one !== index), index] } }))]}>
              {/* Only a screen reader finds it. */}
              <Text color="transparent">{`第 ${index + 1} 张照片${picked.includes(index) ? "，不是它" : ""}`}</Text>
            </Box>
          ))}
        </Row>
      ) : null}
    </Box>
  );
};

const none = { frames: [], picks: {}, width: 330 };

export const TILES: Readonly<Record<string, Widget<TileProps>>> = {
  MyPandaSmall: createWidget<TileProps>("MyPandaSmall", tile, { ...none, size: "small", empty: "preview_my_panda_small" }),
  MyPanda: createWidget<TileProps>("MyPanda", tile, { ...none, size: "medium", empty: "preview_my_panda" }),
  MyPandaLarge: createWidget<TileProps>("MyPandaLarge", tile, { ...none, size: "large", empty: "preview_my_panda_large" }),
  WhoIsUp: createWidget<TileProps>("WhoIsUp", tile, { ...none, size: "medium", empty: "preview_who_is_up" }),
  DailyFaceSmall: createWidget<TileProps>("DailyFaceSmall", tile, { ...none, size: "small", empty: "preview_daily_face_small" }),
  DailyFace: createWidget<TileProps>("DailyFace", tile, { ...none, size: "medium", empty: "preview_daily_face" }),
};
export const COUNT: Widget<CountProps> | null = null;
export const HAS_WIDGETS = true;
