import { Image } from "expo-image";
import { type ReactNode, useEffect, useState } from "react";
import { StyleSheet, View, useWindowDimensions } from "react-native";
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from "react-native-reanimated";

import { useGround, useScrolled } from "@/components/page";
import { Text } from "@/components/ui/text";
import { ON_PHOTO, seeThrough } from "@/design/colors";

import { CROWN, HEROES, HERO_FRONT, HERO_SIZE, type HeroPhoto } from "./heroes";
import { CloseUp, PhotoCredit } from "./panda-photo";
import { type Shown, useCover } from "./shot";

export const PAGE_WIDTH = 480;

/** Latin letters are narrower than Chinese ones. */
export const breadth = (name: string) => [...name].reduce((sum, letter) => sum + (letter.charCodeAt(0) < 256 ? 0.62 : 1), 0);

/** The biggest a name can be written on one line of `width`. */
export const nameSize = (name: string, width: number, most: number) => Math.min(most, Math.floor(width / breadth(name)));

/** A name longer than this allows goes on to a second line. */
const SMALLEST = 34;

function Name({ children, size, centred = false }: { children: string; size: number; centred?: boolean }) {
  return (
    <Text role="heading" aria-level={1} accessibilityRole="header" numberOfLines={centred ? 1 : undefined} className={centred ? "text-center font-display" : "font-display"} style={{ color: ON_PHOTO.ink, fontSize: size, lineHeight: size * 1.2 }}>
      {children}
    </Text>
  );
}

/** The panda in front of its own name. The name comes up from behind its head, and sinks back there as the page is scrolled. */
export function NamedHero({ hero, name, width }: { hero: HeroPhoto; name: string; width: number }) {
  const still = useReducedMotion();
  const scrolled = useScrolled();
  const shown = useSharedValue(still ? 1 : 0);
  const scale = width / HERO_SIZE.width;
  const height = HERO_SIZE.height * scale;
  const size = nameSize(name, width * 0.94, width * 0.39);
  useEffect(() => {
    shown.set(withDelay(120, withTiming(1, { duration: 760, easing: Easing.out(Easing.cubic) })));
  }, [shown]);
  const rise = useAnimatedStyle(() => ({
    opacity: Math.min(1, shown.get() * 2),
    transform: [{ translateY: (1 - shown.get()) * size * 0.5 + (still ? 0 : Math.min(size, Math.max(0, scrolled.get() * 0.45))) }],
  }));
  return (
    <View style={{ width, height }}>
      <Image source={hero.photo} style={StyleSheet.absoluteFill} contentFit="cover" accessible={false} />
      <View aria-hidden style={{ position: "absolute", left: 0, right: 0, top: 0, height: height * 0.42, backgroundImage: ON_PHOTO.head }} />
      {/* The foot of the letters is a little below the top of the head. */}
      <Animated.View style={[{ position: "absolute", left: 0, right: 0, top: (CROWN + 48) * scale - size * 0.98 }, rise]}>
        <Name size={size} centred>{name}</Name>
      </Animated.View>
      <Image source={hero.front} style={{ position: "absolute", left: 0, top: 0, width, height: HERO_FRONT * scale }} contentFit="fill" accessible={false} />
      <View aria-hidden style={[StyleSheet.absoluteFill, { backgroundImage: `linear-gradient(to bottom, ${seeThrough(hero.ground, 0)} 66%, ${seeThrough(hero.ground, 0.8)} 84%, ${hero.ground} 93%)` }]} />
    </View>
  );
}

/** A photo from side to side that goes over into its own dark colour, and what stands on that. */
export function PhotoCover({ panda, stranger = false, lift = 40, minHeight, children }: {
  panda: Shown;
  /** The page is not about this panda, so it says who that is. */
  stranger?: boolean;
  /** How far the words reach up into the photo. */
  lift?: number;
  minHeight?: number;
  children: ReactNode;
}) {
  const { width } = useWindowDimensions();
  const cover = useCover(panda);
  const [gone, setGone] = useState(false);
  const ground = cover?.ground ?? ON_PHOTO.ground;
  const onLayout = useGround(ground, true);
  const pictured = cover !== null && !gone;
  const height = pictured ? Math.min(width * 1.14, 540) : 210;
  return (
    <View style={{ backgroundColor: ground, minHeight }} onLayout={onLayout}>
      <View style={{ height, overflow: "hidden" }}>
        {cover && pictured ? <CloseUp shot={cover} width={width} height={height} close={0.62} at={0.44} onGone={() => setGone(true)} /> : null}
        <View aria-hidden style={{ position: "absolute", left: 0, right: 0, top: 0, height: 130, backgroundImage: ON_PHOTO.head }} />
        <View aria-hidden style={[StyleSheet.absoluteFill, { backgroundImage: `linear-gradient(to bottom, ${seeThrough(ground, 0)} 58%, ${seeThrough(ground, 0.78)} 86%, ${ground} 100%)` }]} />
      </View>
      <View className="w-full max-w-120 self-center px-gutter pb-8" style={{ marginTop: -lift }}>
        {children}
        <PhotoCredit panda={panda} cover who={stranger ? panda.name : undefined} />
      </View>
    </View>
  );
}

/** The layered photo of a panda, where it has one and the screen is not too wide for it. */
export function useHero(slug: string): HeroPhoto | undefined {
  const { width } = useWindowDimensions();
  return width <= PAGE_WIDTH ? HEROES[slug] : undefined;
}

/** The top of a panda's page: its photo, its name, and what stands under that. The page of a `place` bears the name of that. */
export function PandaCover({ panda, place, whole = false, high = false, children }: {
  panda: Shown;
  place?: string;
  /** As high as the screen, so that nothing else is seen at first. */
  whole?: boolean;
  /** Starts the words right under the chin: there are more of them. */
  high?: boolean;
  children?: ReactNode;
}) {
  const { width, height } = useWindowDimensions();
  const minHeight = whole ? height : undefined;
  const hero = useHero(panda.slug);
  const name = place ?? panda.name;
  const onLayout = useGround(hero?.ground, true);
  if (!hero) {
    const size = Math.max(SMALLEST, nameSize(name, Math.min(width, PAGE_WIDTH) - 48, 86));
    return (
      <PhotoCover panda={panda} stranger={place !== undefined} lift={size * 0.72} minHeight={minHeight}>
        <Name size={size}>{name}</Name>
        {children}
      </PhotoCover>
    );
  }
  return (
    <View style={{ backgroundColor: hero.ground, minHeight }} onLayout={onLayout}>
      <NamedHero hero={hero} name={name} width={width} />
      <View className="px-gutter pb-8" style={{ marginTop: -width * (high ? 0.25 : 0.13) }}>
        {children}
        <PhotoCredit panda={panda} who={place === undefined ? undefined : panda.name} />
      </View>
    </View>
  );
}
