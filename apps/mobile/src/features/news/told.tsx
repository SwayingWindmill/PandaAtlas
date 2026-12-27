import { Image } from "expo-image";
import { router } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Svg, { Circle } from "react-native-svg";

import { Icon } from "@/components/icons";
import { Text } from "@/components/ui/text";
import { LIFT, ON_PHOTO, PINK } from "@/design/colors";
import { Photo } from "@/features/portraits/photo";
import { Round } from "@/features/portraits/panda-photo";
import type { Shown } from "@/features/portraits/shot";
import { useColors } from "@/lib/theme";

import { type News, dayTold, inTwo, namesOf, tallyOf } from "./news";

const FACE = 66;
const AROUND = 78;
const LINE = 3;

const openPanda = ({ pandas: [{ slug }] }: News) => router.push({ pathname: "/pandas/[slug]", params: { slug } });

/** Its face, and around that how much of the time has passed. */
function Face({ panda, passed }: { panda: Shown; passed: number | null }) {
  const { line } = useColors();
  const out = (AROUND - LINE) / 2;
  const round = 2 * Math.PI * out;
  return (
    <View className="items-center justify-center" style={{ width: AROUND, height: AROUND }}>
      {passed === null ? null : (
        <Svg width={AROUND} height={AROUND} style={{ position: "absolute" }}>
          <Circle cx={AROUND / 2} cy={AROUND / 2} r={out} fill="none" stroke={line} strokeWidth={LINE} />
          <Circle cx={AROUND / 2} cy={AROUND / 2} r={out} fill="none" stroke={PINK.flat} strokeWidth={LINE} strokeLinecap="round" strokeDasharray={[passed * round, round]} transform={`rotate(-90 ${AROUND / 2} ${AROUND / 2})`} />
        </Svg>
      )}
      <Round panda={panda} size={FACE} />
    </View>
  );
}

/** A dot for every day it takes, the days gone by in pink. */
function Days({ day, days, onPhoto = false }: { day: number; days: number; onPhoto?: boolean }) {
  const { line } = useColors();
  return (
    <View aria-hidden className="flex-row gap-1 py-2.5">
      {Array.from({ length: days }, (_, index) => (
        <View key={index} style={{ flex: 1, aspectRatio: 1, borderRadius: 9, backgroundColor: index < day ? PINK.flat : onPhoto ? ON_PHOTO.ink : line, opacity: index < day || !onPhoto ? 1 : 0.32 }} />
      ))}
    </View>
  );
}

/** One piece of news in a list: who, when and what. */
export function NewsRow({ news, today, source = false }: { news: News; today: string; source?: boolean }) {
  const tally = tallyOf(news, today);
  const when = tally?.days ? `第 ${tally.day} 天` : dayTold(news.happenedOn, today);
  const names = namesOf(news);
  return (
    <Pressable role="link" accessibilityLabel={`${names}，${when}，${news.line}`} onPress={() => openPanda(news)} className="-ml-1.5 flex-row items-center gap-3 py-2 active:opacity-70">
      <Face panda={news.pandas[0]} passed={tally?.days ? tally.day / tally.days : null} />
      <View className="min-w-0 flex-1">
        <View className="flex-row items-baseline justify-between gap-3">
          <Text variant="headline" numberOfLines={1} className="min-w-0 shrink font-display">{names}</Text>
          <Text variant="footnote" className="text-soft tabular-nums">{when}</Text>
        </View>
        <Text>{inTwo(news.line, 13)}</Text>
        {source ? <Text variant="label" className="pt-0.5 text-soft">{news.sourcePublisher}</Text> : null}
      </View>
    </Pressable>
  );
}

/** The piece of news a page opens with, on a photo of that day. */
export function NewsLead({ news, today }: { news: News; today: string }) {
  const [photo] = news.photos;
  const [gone, setGone] = useState(false);
  if (!photo || gone) return <NewsRow news={news} today={today} />;
  const tally = tallyOf(news, today);
  const names = namesOf(news);
  const title = tally?.said ?? news.title;
  const shown = news.pandas.find(({ slug }) => slug === photo.pandaSlug);
  return (
    <Pressable role="link" accessibilityLabel={`${names}，${title}，${news.line}`} onPress={() => openPanda(news)} className="mb-3 active:opacity-85" style={{ aspectRatio: 0.98, borderRadius: 32, borderCurve: "continuous", boxShadow: LIFT.photo }}>
      <View className="flex-1 justify-end bg-line" style={{ borderRadius: 32, borderCurve: "continuous", overflow: "hidden" }}>
        <Image source={photo.url} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="top" transition={220} onError={() => setGone(true)} accessible={false} />
        <View aria-hidden style={[StyleSheet.absoluteFill, { backgroundImage: ON_PHOTO.foot }]} />
        <View className="px-5 pb-4">
          <Text className="font-strong" style={{ color: ON_PHOTO.ink }}>{names}</Text>
          <Text variant="heading" role="none" className="tabular-nums" style={{ color: ON_PHOTO.ink }}>{title}</Text>
          <Text variant="footnote" style={{ color: ON_PHOTO.ink, opacity: 0.92 }}>{news.line}</Text>
          {tally?.days ? <Days day={tally.day} days={tally.days} onPhoto /> : null}
          <Text variant="label" style={{ color: ON_PHOTO.ink, opacity: 0.75 }}>{`${shown && news.pandas.length > 1 ? `图中是${shown.name}，` : ""}照片 ${photo.credit}`}</Text>
        </View>
      </View>
    </Pressable>
  );
}

/** One piece of news on the page of a panda it is about, with where it was read. */
export function NewsTold({ news, slug, today }: { news: News; slug: string; today: string }) {
  const { soft } = useColors();
  const tally = tallyOf(news, today);
  const photo = news.photos.find(({ pandaSlug }) => pandaSlug === slug) ?? news.photos[0];
  const shown = photo && news.pandas.find((panda) => panda.slug === photo.pandaSlug);
  // Who published the news stands right below its own photo.
  const credit = [shown?.slug === slug ? null : `图中是${shown?.name}`, photo?.credit === news.sourcePublisher ? null : `照片 ${photo?.credit}`].filter(Boolean).join("，");
  return (
    <View className="pb-8">
      <Text variant="footnote" className="text-soft tabular-nums">{dayTold(news.happenedOn, today)}</Text>
      <Text variant="figure" accessibilityRole="header">{news.title}</Text>
      <Text>{`${news.line}${tally ? `今天是${tally.said}。` : ""}`}</Text>
      {tally?.days ? <Days day={tally.day} days={tally.days} /> : null}
      {photo && shown ? <View className="-mb-5 pt-3"><Photo url={photo.url} label={`${shown.name}的照片`} credit={credit || null} /></View> : null}
      <Pressable role="link" accessibilityLabel={`看原文，${news.sourcePublisher}`} onPress={() => void WebBrowser.openBrowserAsync(news.sourceUrl)} className="min-h-11 flex-row items-center gap-1 self-start active:opacity-60">
        <Text variant="footnote" className="text-soft">{`${news.sourcePublisher}，${dayTold(news.publishedOn, today)}`}</Text>
        <Icon name="go" size={16} color={soft} />
      </Pressable>
    </View>
  );
}
