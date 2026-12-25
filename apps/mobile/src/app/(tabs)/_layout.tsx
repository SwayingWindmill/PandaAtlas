import { NativeTabs } from "expo-router/native-tabs";
import { DynamicColorIOS, Platform } from "react-native";

import { NATIVE_SYMBOLS, nanoSymbol } from "@/lib/native-symbols";
import { IOS, useIOSColors } from "@/lib/theme";

/**
 * Lucide glyphs, because the system tab bar takes images, not components. The bar tints them: secondary label at rest, tint when selected. A native build
 * uses them as custom SF Symbols and VectorDrawables (see `lib/native-symbols.ts`), which scale with
 * the bar and follow the symbol weight; Expo Go uses the same glyphs as template PNGs at 25pt.
 * Regenerate both from Lucide with `node scripts/tab-icons.mjs`.
 */
const TAB_ICON = {
  mine: require("../../../assets/tab-icons/mine.png"),
  face: require("../../../assets/tab-icons/face.png"),
  find: require("../../../assets/tab-icons/search.png"),
  map: require("../../../assets/tab-icons/map.png"),
  me: require("../../../assets/tab-icons/me.png"),
};

/**
 * A tab's icon element. This is a function, not a component: `NativeTabs.Trigger` reads its direct
 * children by type, so an icon inside a `<TabIcon>` wrapper is never found and the bar draws no glyph.
 */
function tabIcon(symbol: Parameters<typeof nanoSymbol>[0], png: number) {
  return NATIVE_SYMBOLS ? (
    <NativeTabs.Trigger.Icon {...nanoSymbol(symbol)} renderingMode="template" />
  ) : (
    <NativeTabs.Trigger.Icon src={png} renderingMode="template" />
  );
}

const iosTint = Platform.OS === "ios" ? DynamicColorIOS({ light: IOS.light.tint, dark: IOS.dark.tint }) : null;

export default function TabsLayout() {
  const colors = useIOSColors();
  const tint = iosTint ?? colors.tint;
  // iOS 26 draws this bar in Liquid Glass and ignores backgroundColor and blurEffect.
  // Earlier iOS uses the system tab bar. Android uses _layout.android.tsx, web _layout.web.tsx.
  return (
    <NativeTabs
      tintColor={tint}
      minimizeBehavior="never"
      disableTransparentOnScrollEdge
    >
      <NativeTabs.Trigger name="(today)">
        <NativeTabs.Trigger.Label>我的熊猫</NativeTabs.Trigger.Label>
        {tabIcon("mine", TAB_ICON.mine)}
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="guess">
        <NativeTabs.Trigger.Label>认脸</NativeTabs.Trigger.Label>
        {tabIcon("face", TAB_ICON.face)}
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="find">
        <NativeTabs.Trigger.Label>找熊猫</NativeTabs.Trigger.Label>
        {tabIcon("search", TAB_ICON.find)}
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="map">
        <NativeTabs.Trigger.Label>地图</NativeTabs.Trigger.Label>
        {tabIcon("map", TAB_ICON.map)}
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="me">
        <NativeTabs.Trigger.Label>我</NativeTabs.Trigger.Label>
        {tabIcon("me", TAB_ICON.me)}
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
