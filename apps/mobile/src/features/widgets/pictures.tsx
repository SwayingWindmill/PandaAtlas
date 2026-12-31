import { useQuery } from "@tanstack/react-query";
import { Image } from "expo-image";
import { type ReactNode, createContext, use, useEffect, useState } from "react";
import { StyleSheet, Text as RNText, type TextStyle, View, type ViewStyle } from "react-native";
import Svg, { Path } from "react-native-svg";

import { Icon, type IconName } from "@/components/icons";
import { BLACK, ON_PHOTO, PINK, TILE, seeThrough } from "@/design/colors";
import { nameSize } from "@/features/portraits/cover";
import { CROWN, HEROES, HERO_SIZE, type HeroPhoto } from "@/features/portraits/heroes";
import { CloseUp } from "@/features/portraits/panda-photo";
import { useCover } from "@/features/portraits/shot";
import { DOING } from "@/features/roster/places";
import { pandaCoverQueryOptions } from "@/lib/covers";

import type { Picture } from "./frames";
import type { TileSize } from "./tile";

/** Tells whoever takes a picture of this that one more photo is wanted, and calls back once it is there. */
export const Photos = createContext<{ wanted: () => void; shown: () => void } | null>(null);

function Photo({ source, style }: { source: number; style: { left: number; top: number; width: number; height: number } }) {
  const photos = use(Photos);
  useEffect(() => photos?.wanted(), [photos]);
  return <Image source={source} style={[{ position: "absolute" }, style]} contentFit="fill" onDisplay={photos?.shown} accessible={false} />;
}

/** The words of a picture do not grow with those of the phone: it would no longer fit its tile. */
function Say({ children, size, line = size * 1.3, face = "RoundStrong", style }: { children: string; size: number; line?: number; face?: "RoundStrong" | "RoundName"; style?: TextStyle }) {
  return <RNText allowFontScaling={false} numberOfLines={1} style={[{ fontFamily: face, fontSize: size, lineHeight: line, color: ON_PHOTO.ink }, style]}>{children}</RNText>;
}

function Line({ children, icon, size, color = ON_PHOTO.ink, style }: { children: string; icon?: IconName; size: number; color?: string; style?: ViewStyle }) {
  return (
    <View style={[{ flexDirection: "row", alignItems: "center", gap: size * 0.35 }, style]}>
      {icon ? <Icon name={icon} size={size * 1.05} color={color} bold /> : null}
      <Say size={size} style={{ color, flexShrink: 1, textShadowColor: color === ON_PHOTO.ink ? TILE.behind : undefined, textShadowRadius: size * 0.5 }}>{children}</Say>
    </View>
  );
}

/** Half the width of most heads in the photos, as a part of the photo. */
const HEAD = 0.378;
/** From the top of a head to the middle of its face, in dots of the photo. */
const BROW = HEAD * HERO_SIZE.width * 0.92;

/** Where a photo goes for its head to stand at `x`, `top`, `scale` being that of a head of the usual size. */
function placed({ face: [across, down, half] }: HeroPhoto, x: number, top: number, scale: number) {
  const zoom = scale * Math.min(1.3, HEAD / half);
  return { left: x - across * HERO_SIZE.width * zoom, top: top + BROW * scale - down * HERO_SIZE.height * zoom, width: HERO_SIZE.width * zoom, height: HERO_SIZE.height * zoom };
}

const across = (color: string, [from, to]: [number, number], [solid, gone]: [number, number]): ViewStyle => ({
  position: "absolute",
  top: 0,
  bottom: 0,
  left: Math.min(from, to),
  width: Math.abs(to - from),
  backgroundImage: `linear-gradient(to ${to > from ? "right" : "left"}, ${color} ${solid}%, ${seeThrough(color, 0)} ${gone}%)`,
});

/** A long tile is measured on one of 338 by 158. Android makes them higher: then the heads stand lower by a part of the room there is `over`. */
function long(width: number, height: number): { unit: number; over: number } {
  const unit = Math.min(height / 158, width / 338);
  return { unit, over: (height / unit - 158) * 0.35 };
}

type Named = Extract<Picture, { kind: "named" }>;
interface Sized { size: TileSize; width: number; height: number }

/** A panda in front of its name, or of what there is to say of it today. */
function InFront({ picture: { word, tone, line, icon, more, asleep }, hero, size, width, height }: { picture: Named; hero: HeroPhoto } & Sized) {
  const wide = long(width, height);
  const unit = size === "large" ? Math.min(width / 338, height / 354) : size === "small" ? Math.min(width, height) / 158 : wide.unit;
  const birthday = tone === "birthday" && !hero.holes;
  const number = /^\d+$/.test(word);
  // Some have a back higher than their head: that would stand before the name.
  const higher = Math.max(0, hero.face[1] * HERO_SIZE.height - hero.face[2] * HERO_SIZE.width * 0.92 - CROWN);
  const extra = size === "medium" ? wide.over : (height / unit - (size === "large" ? 354 : 158)) * 0.5;
  const [scale, x, top] = size === "large"
    ? [birthday && higher < 100 ? 0.285 : 0.238, width / 2, (birthday ? 106 : 124) + extra]
    : size === "medium" ? [0.166, width - 86 * unit, 34 + extra] : [birthday ? 0.137 : 0.108, width / 2, (birthday ? 60 : 62) + extra];
  const at = placed(hero, x, (top + higher * scale * 0.8) * unit, scale * unit);
  const beside = x - 96 * unit;
  const letters = size === "large"
    ? nameSize(word, 312 * unit, (birthday ? 108 : number ? 148 : 128) * unit)
    : size === "medium" ? nameSize(word, Math.max(width - 122 * unit, 0), (number ? 132 : 104) * unit) : nameSize(word, 144 * unit, (birthday ? 60 : number ? 74 : 67) * unit);
  // The foot of the letters is a little below the top of the head; beside it, they stand on the line.
  const foot = size === "medium" ? height - (40 + extra) * unit : (top + 34 * scale) * unit;
  const ink = birthday ? PINK.ink : tone === "name" ? ON_PHOTO.ink : PINK.flat;
  const quiet = birthday ? PINK.ink : ON_PHOTO.ink;
  const ground = hero.ground;
  return (
    <View style={{ flex: 1, backgroundColor: ground, backgroundImage: birthday ? TILE.birthday : undefined }}>
      {birthday ? null : (
        <>
          <Photo source={hero.photo} style={at} />
          <View style={across(ground, [at.left - 1, size === "medium" ? Math.max(at.left + 40 * unit, beside + 34 * unit) : at.left + 26 * unit], [size === "medium" ? 30 : 4, 100])} />
          <View style={across(ground, [at.left + at.width + 1, at.left + at.width - 26 * unit], [4, 100])} />
        </>
      )}
      <Say size={letters} line={letters * 1.2} face="RoundName" style={{ position: "absolute", top: foot - letters * 1.03, left: size === "medium" ? 14 * unit : 0, right: size === "medium" ? undefined : 0, textAlign: "center", color: ink }}>{word}</Say>
      <Photo source={hero.whole} style={at} />
      {size === "medium" ? null : <View style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: height * (birthday ? 0.3 : 0.46), backgroundImage: birthday ? TILE.birthdayFoot : `linear-gradient(to bottom, ${seeThrough(ground, 0)} 0%, ${seeThrough(BLACK, 0.72)} 82%)` }} />}
      {asleep ? <View style={[StyleSheet.absoluteFill, { backgroundColor: TILE.asleep }]} /> : null}
      {size === "large" ? (
        <View style={{ position: "absolute", left: 20 * unit, right: 20 * unit, bottom: 17 * unit }}>
          <Say size={nameSize(line, 298 * unit, 25 * unit)} line={32 * unit} face="RoundName" style={{ color: quiet }}>{line}</Say>
          {more ? <Line size={nameSize(more, 270 * unit, 15 * unit)} color={quiet}>{more}</Line> : null}
        </View>
      ) : (
        <Line icon={icon} color={quiet} size={size === "medium" ? nameSize(line, width - 150 * unit, 17 * unit) : nameSize(line, (icon ? 122 : 144) * unit, 15 * unit)} style={{ position: "absolute", bottom: 11 * unit, left: size === "medium" ? 16 * unit : 0, right: size === "medium" ? undefined : 0, justifyContent: "center" }}>{line}</Line>
      )}
    </View>
  );
}

/** A panda without a photo of that kind: its name stands on the photo it has. */
function OnCover({ picture: { panda, word, tone, line, icon, more, asleep }, size, width, height }: { picture: Named } & Sized) {
  const cover = useCover(panda);
  const photos = use(Photos);
  const [gone, setGone] = useState(false);
  const unit = Math.min(width, height) / (size === "large" ? 338 : 158);
  const ground = cover?.ground ?? ON_PHOTO.ground;
  useEffect(() => photos?.wanted(), [photos]);
  // Only a panda without any photo is done without one. A photo that did not come is tried again another time.
  const { data: url } = useQuery(pandaCoverQueryOptions(panda.id));
  useEffect(() => {
    if (url === null) photos?.shown();
  }, [url, photos]);
  const letters = nameSize(word, width * 0.86, (size === "large" ? 76 : 38) * unit);
  return (
    <View style={{ flex: 1, backgroundColor: ground, overflow: "hidden" }}>
      {cover && !gone ? <CloseUp shot={cover} width={width} height={height} close={size === "medium" ? 0.82 : 0.6} at={size === "medium" ? 0.46 : 0.34} onShown={photos?.shown} onGone={() => setGone(true)} /> : null}
      <View style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: height * 0.72, backgroundImage: `linear-gradient(to bottom, ${seeThrough(ground, 0)} 0%, ${seeThrough(BLACK, 0.78)} 88%)` }} />
      {asleep ? <View style={[StyleSheet.absoluteFill, { backgroundColor: TILE.asleep }]} /> : null}
      <View style={{ position: "absolute", left: 14 * unit, right: 14 * unit, bottom: 10 * unit }}>
        <Say size={letters} line={letters * 1.16} face="RoundName" style={{ color: tone === "name" ? ON_PHOTO.ink : PINK.flat }}>{word}</Say>
        <Line icon={icon} size={nameSize(line, width - (icon ? 52 : 28) * unit, (size === "large" ? 19 : 14) * unit)}>{line}</Line>
        {size === "large" && more ? <Line size={nameSize(more, width - 28 * unit, 15 * unit)}>{more}</Line> : null}
      </View>
    </View>
  );
}

function Strip({ hero, width, height, unit, top, scale }: { hero: HeroPhoto; width: number; height: number; unit: number; top: number; scale: number }) {
  const at = placed(hero, width / 2, top * unit, scale * unit);
  const end = Math.min(0, at.top) + at.height;
  return (
    <View style={{ width, height, overflow: "hidden", backgroundColor: hero.ground }}>
      <Photo source={hero.photo} style={{ ...at, top: Math.min(0, at.top) }} />
      {/* Some photos end soon below the face. */}
      {end < height ? <View style={{ position: "absolute", left: 0, right: 0, top: end - 40 * unit, height: 41 * unit, backgroundImage: `linear-gradient(to bottom, ${seeThrough(hero.ground, 0)}, ${hero.ground} 96%)` }} /> : null}
    </View>
  );
}

/** Those awake take more room than those who rest. */
function Awake({ pandas, width, height }: { pandas: Extract<Picture, { kind: "awake" }>["pandas"]; width: number; height: number }) {
  const { unit, over } = long(width, height);
  const parts = pandas.map(({ activity }) => (activity === "resting" ? 1 : 1.42));
  const all = parts.reduce((sum, part) => sum + part, 0);
  const wide = Math.max(1, width / unit / 338);
  return (
    <View style={{ flex: 1, flexDirection: "row", backgroundColor: BLACK }}>
      {pandas.map(({ panda, activity }, index) => {
        const hero = HEROES[panda.slug];
        const part = (width * parts[index]!) / all;
        const rests = activity === "resting";
        const said = activity === null ? null : rests ? "歇着" : DOING[activity];
        return (
          <View key={panda.id} style={{ width: part, height, overflow: "hidden" }}>
            {hero ? <Strip hero={hero} width={part + 1} height={height} unit={unit} top={22 + over} scale={0.135 * wide} /> : null}
            {rests ? <View style={[StyleSheet.absoluteFill, { backgroundColor: TILE.asleep }]} /> : null}
            <View style={{ position: "absolute", left: 0, right: 0, top: "45%", bottom: 0, backgroundImage: TILE.strip }} />
            <View style={{ position: "absolute", left: 0, right: 0, bottom: 9 * unit, alignItems: "center", opacity: rests ? 0.86 : 1 }}>
              <Say size={nameSize(panda.name, part * 0.94, 19 * unit)} line={24 * unit} face="RoundName">{panda.name}</Say>
              {said ? <Line icon={rests ? "moon" : undefined} size={nameSize(said, part * (rests ? 0.6 : 0.94), 12 * unit)}>{said}</Line> : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}

/** Words on a black shape like the patch around a panda's eye. */
function EyePatch({ width, height, style, children }: { width: number; height: number; style: ViewStyle; children: ReactNode }) {
  return (
    <View style={[{ position: "absolute", width, height, alignItems: "center", justifyContent: "center" }, style]}>
      {/* A phone turns an Svg around its corner, a view around its middle. */}
      <View style={[StyleSheet.absoluteFill, { transform: [{ rotate: "-6deg" }] }]}>
        <Svg preserveAspectRatio="none" viewBox="0 0 100 100" width={width} height={height}>
          <Path d="M55 1C81 0 100 19 99 45C98 72 80 98 50 99C21 100 2 81 1 56C0 28 25 2 55 1Z" fill={BLACK} />
        </Svg>
      </View>
      {children}
    </View>
  );
}

function Ask({ options, name, out, names, width, height }: Extract<Picture, { kind: "ask" }> & { width: number; height: number }) {
  const { unit, over } = long(width, height);
  const part = width / options.length;
  // The one in the middle looks over the question.
  const grown = Math.min(1.15, height / unit / 158);
  return (
    <View style={{ flex: 1, flexDirection: "row", backgroundColor: BLACK }}>
      {options.map((slug, index) => {
        const hero = HEROES[slug];
        const missed = out.indexOf(slug);
        return (
          <View key={slug} style={{ width: part, height, overflow: "hidden" }}>
            {hero ? <Strip hero={hero} width={part + 1} height={height} unit={unit} top={(index === 1 ? 2 : 14) + over} scale={(index === 1 ? 0.122 : 0.142) * grown} /> : null}
            {missed >= 0 ? (
              <View style={[StyleSheet.absoluteFill, { backgroundColor: TILE.asleep, alignItems: "center", justifyContent: "flex-end", paddingBottom: 9 * unit }]}>
                <Say size={nameSize(names[missed]!, part * 0.9, 19 * unit)} line={24 * unit} face="RoundName">{names[missed]!}</Say>
              </View>
            ) : null}
          </View>
        );
      })}
      <EyePatch width={112 * unit} height={56 * unit} style={{ left: width / 2 - 56 * unit, bottom: 4 * unit }}>
        <Say size={11 * unit} line={14 * unit}>哪只是</Say>
        <Say size={nameSize(name, 90 * unit, 24 * unit)} line={28 * unit} face="RoundName">{name}</Say>
      </EyePatch>
    </View>
  );
}

function Who({ slug, width, height }: { slug: string; width: number; height: number }) {
  const unit = Math.min(width, height) / 158;
  const hero = HEROES[slug];
  return (
    <View style={{ flex: 1, backgroundColor: BLACK }}>
      {hero ? <Strip hero={hero} width={width} height={height} unit={Math.max(width, height) / 158} top={12} scale={0.15} /> : null}
      <EyePatch width={112 * unit} height={54 * unit} style={{ left: width / 2 - 56 * unit, bottom: 8 * unit }}><Say size={20 * unit} line={26 * unit} face="RoundName">它是谁？</Say></EyePatch>
    </View>
  );
}

const EYES = "M14.5 2.5C7.5 1.5 2 9 1.5 17.5c-.4 7 5.5 10.5 10 6.5 3-2.6 2.5-5.5 5-9.5C20 9 20.5 3.3 14.5 2.5zM33.5 2.5c7-1 12.5 6.500 13 15 .4 7-5.500 10.500-10 6.500-3-2.600-2.500-5.500-5-9.500-3.500-5.500-4-11.200 2-12z";

/** One tile of the home screen, as large as it is there. */
export function Tile({ picture, size, width, height }: { picture: Picture } & Sized) {
  const hero = picture.kind === "named" ? HEROES[picture.panda.slug] : undefined;
  return (
    <View aria-hidden collapsable={false} style={{ width, height, overflow: "hidden" }}>
      {picture.kind === "awake" ? <Awake pandas={picture.pandas} width={width} height={height} />
        : picture.kind === "ask" ? <Ask {...picture} width={width} height={height} />
        : picture.kind === "eyes" ? <Svg width={width} height={height} viewBox="0 0 48 28"><Path d={EYES} fill={ON_PHOTO.ink} /></Svg>
        : picture.kind === "who" ? <Who slug={picture.slug} width={width} height={height} />
        : hero ? <InFront picture={picture} hero={hero} size={size} width={width} height={height} />
        : <OnCover picture={picture} size={size} width={width} height={height} />}
    </View>
  );
}
