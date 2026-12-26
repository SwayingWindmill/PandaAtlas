import { useQuery } from "@tanstack/react-query";
import { type Href, router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import * as WebBrowser from "expo-web-browser";
import { Linking, Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { goBack } from "@/components/page";
import { groundAt } from "@/design/ground";
import { HILL_INK } from "@/design/hill-light";
import { HILL_TYPE } from "@/design/hill-type";
import { CHENGDU } from "@/design/sun";
import { shortDay } from "@/features/engagement/seen";
import { useFollowVenue } from "@/features/engagement/followed-venues";
import { clockLine, shortPlace } from "@/features/hills/places";
import { Press, PressWords } from "@/features/hills/press";
import { hasPicture, Standing } from "@/features/hills/standing";
import { useNow } from "@/features/my-panda/store";
import { venueNewsQueryOptions } from "@/features/venue-news/venue-news";

import { type Facility, hostname, institutionQueryOptions } from "./institutions";

const ROW = 3;
/** More rows than this and the way to the rest of the page gets too long; everyone else is named. */
const ROWS = 4;
const NEWS_SHOWN = 6;

function navigateTo({ name, coordinates }: Facility) {
  if (!coordinates) return;
  const { latitude, longitude } = coordinates;
  const label = encodeURIComponent(name);
  void Linking.openURL(
    Platform.select({
      ios: `maps:?q=${label}&ll=${latitude},${longitude}`,
      android: `geo:${latitude},${longitude}?q=${latitude},${longitude}(${label})`,
      default: `https://www.openstreetmap.org/?mlat=${latitude}&mlon=${longitude}#map=15/${latitude}/${longitude}`,
    }),
  );
}

/** What a visitor needs to know, a sentence at a time, as the place itself publishes it. */
function sentencesOf({ guide, tips }: Facility): string[] {
  return [...guide.map(({ label, value }) => `${label}：${value}`), ...tips.map((tip) => tip.text)].map((text) =>
    /[。！？.]$/.test(text) ? text : `${text}。`,
  );
}

/** A home of pandas: the time there, who lives there, and how to go. */
export function PlacePage({ slug }: { slug: string }) {
  const insets = useSafeAreaInsets();
  const now = useNow();
  const { data: place, isError, refetch } = useQuery(institutionQueryOptions(slug));
  const { data: news } = useQuery(venueNewsQueryOptions(slug));
  const { following, toggle } = useFollowVenue(slug);

  const located = place?.facilities.find(({ coordinates }) => coordinates);
  const spot = located?.coordinates ? { lat: located.coordinates.latitude, lng: located.coordinates.longitude } : CHENGDU;
  const { tones, ink } = groundAt(now.getTime(), spot);
  const status = <StatusBar style={ink === HILL_INK.light ? "light" : "dark"} />;
  const back = (
    <View style={styles.words}>
      <PressWords label="回去" color={ink} onPress={goBack} />
    </View>
  );

  if (!place) {
    return (
      <View style={[styles.page, { backgroundColor: tones[0], paddingTop: insets.top + 10 }]}>
        {status}
        {back}
        <Text style={[HILL_TYPE.story, styles.text, { color: ink }]}>{isError ? "这个地方暂时没读出来。" : "正在过去"}</Text>
        {isError ? (
          <View style={[styles.words, styles.text]}>
            <PressWords label="再试一次" color={tones[0]} fill={ink} onPress={() => void refetch()} />
          </View>
        ) : null}
      </View>
    );
  }

  const name = shortPlace(place.name);
  const pictured = place.residents.filter(hasPicture);
  const standing = pictured.slice(0, ROW * ROWS);
  const rows = Array.from({ length: Math.ceil(standing.length / ROW) }, (_, row) => standing.slice(row * ROW, (row + 1) * ROW));
  const named = [...pictured.slice(ROW * ROWS), ...place.residents.filter((panda) => !hasPicture(panda))];
  const last = tones[rows.length % 3]!;
  const go = (href: Href) => () => router.push(href);
  const openPanda = (panda: string) => router.push({ pathname: "/pandas/[slug]", params: { slug: panda } });
  const web = (url: string) => () => void WebBrowser.openBrowserAsync(url);
  const guides = place.facilities.filter((facility) => sentencesOf(facility).length > 0 || facility.coordinates);

  return (
    <ScrollView style={{ backgroundColor: last }} contentContainerStyle={styles.page} showsVerticalScrollIndicator={false}>
      {status}
      <View style={{ backgroundColor: tones[0], paddingTop: insets.top + 10 }}>
        {back}
        <Text accessibilityRole="header" style={[HILL_TYPE.title, styles.text, styles.name, { color: ink }]}>
          {name}
        </Text>
        {located?.timeZone ? <Text style={[HILL_TYPE.line, styles.text, styles.figures, { color: ink }]}>{clockLine(now.getTime(), located.timeZone)}</Text> : null}
        <View style={[styles.words, styles.doing]}>
          {place.liveCamUrl ? <PressWords role="link" label="看直播" color={tones[0]} fill={ink} onPress={web(place.liveCamUrl)} /> : null}
          {place.residents.length > 0 ? (
            <PressWords role="link" label="我去了这里" color={ink} onPress={go({ pathname: "/institutions/[slug]/checkin", params: { slug } })} />
          ) : null}
        </View>
        {place.summary ? <Text style={[HILL_TYPE.story, styles.text, { color: ink }]}>{place.summary}</Text> : null}
        {place.residents.length > 0 ? (
          <Text accessibilityRole="header" style={[HILL_TYPE.name, styles.text, styles.heading, { color: ink }]}>
            {`${place.residents.length} 只熊猫住在这里`}
          </Text>
        ) : null}
        {rows[0] ? null : <Names pandas={named} ink={ink} onOpen={openPanda} />}
      </View>
      {rows.map((row, index) => (
        <View key={row[0]!.id} style={{ backgroundColor: tones[index % 3] }}>
          <Standing pandas={row.map(({ id, slug: panda, name: called }) => ({ id, slug: panda, name: called }))} tone={tones[(index + 1) % 3]!} ink={ink} onPress={(panda) => openPanda(panda.slug)} />
        </View>
      ))}
      <View style={{ backgroundColor: last, paddingBottom: insets.bottom + 64 }}>
        {rows[0] ? <Names pandas={named} ink={ink} onOpen={openPanda} /> : null}
        {guides.map((facility) => (
          <View key={facility.id} style={styles.part}>
            <Text accessibilityRole="header" style={[HILL_TYPE.name, { color: ink }]}>
              {guides.length > 1 ? `去${shortPlace(facility.name)}` : "去看它们"}
            </Text>
            {sentencesOf(facility).map((sentence) => (
              <Text key={sentence} selectable style={[HILL_TYPE.body, { color: ink }]}>
                {sentence}
              </Text>
            ))}
            {facility.coordinates ? <PressWords role="link" label="带我过去" color={ink} onPress={() => navigateTo(facility)} /> : null}
          </View>
        ))}
        {news && news.length > 0 ? (
          <View style={styles.part}>
            <Text accessibilityRole="header" style={[HILL_TYPE.name, { color: ink }]}>
              最近的事
            </Text>
            {news.slice(0, NEWS_SHOWN).map((item) => (
              <Press key={item.id} role="link" label={`${item.headline}，${item.sourcePublisher}`} onPress={web(item.sourceUrl)} style={styles.news}>
                <Text style={[HILL_TYPE.action, { color: ink }]}>{item.headline}</Text>
                <Text style={[HILL_TYPE.small, { color: ink }]}>{`${shortDay(item.publishedOn)}，${item.sourcePublisher}`}</Text>
              </Press>
            ))}
          </View>
        ) : null}
        {place.former.length > 0 ? (
          <View style={styles.former}>
            <Text accessibilityRole="header" style={[HILL_TYPE.name, styles.text, { color: ink }]}>
              以前住在这里
            </Text>
            <Names pandas={place.former.map(({ panda }) => panda)} ink={ink} onOpen={openPanda} />
          </View>
        ) : null}
        <View style={[styles.words, styles.end]}>
          <PressWords label={following ? `不再关注${name}` : `关注${name}的消息`} color={ink} onPress={toggle} />
          {place.websiteUrl ? <PressWords role="link" label={`${name}的官网`} color={ink} onPress={web(place.websiteUrl)} /> : null}
          <View style={styles.sources}>
            <Text style={[HILL_TYPE.small, { color: ink }]}>资料来自</Text>
            {[...new Map([...place.sources, ...place.facilities.flatMap(({ sourceUrls }) => sourceUrls)].map((url) => [hostname(url), url]))].map(([host, url]) => (
              <Press key={host} role="link" label={`来源，${host}`} onPress={web(url)}>
                <Text style={[HILL_TYPE.small, styles.source, { color: ink }]}>{host}</Text>
              </Press>
            ))}
          </View>
        </View>
      </View>
    </ScrollView>
  );
}

function Names({ pandas, ink, onOpen }: { pandas: readonly { id: string; slug: string; name: string }[]; ink: string; onOpen: (slug: string) => void }) {
  if (pandas.length === 0) return null;
  return (
    <View style={styles.names}>
      {pandas.map((panda) => (
        <PressWords key={panda.id} role="link" label={panda.name} color={ink} onPress={() => onOpen(panda.slug)} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { width: "100%", maxWidth: 480, minHeight: "100%", alignSelf: "center" },
  words: { alignItems: "flex-start", paddingHorizontal: 22 },
  text: { paddingHorizontal: 22 },
  name: { paddingTop: 12, paddingBottom: 4 },
  figures: { fontVariant: ["tabular-nums"] },
  doing: { flexDirection: "row", columnGap: 22, paddingTop: 18, paddingBottom: 18 },
  heading: { paddingTop: 36 },
  names: { flexDirection: "row", flexWrap: "wrap", columnGap: 22, paddingHorizontal: 22, paddingBottom: 24 },
  part: { gap: 10, paddingHorizontal: 22, paddingBottom: 40, alignItems: "flex-start" },
  news: { alignSelf: "stretch" },
  former: { gap: 6 },
  end: { paddingTop: 8 },
  sources: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 16, paddingTop: 24 },
  source: { textDecorationLine: "underline" },
});
