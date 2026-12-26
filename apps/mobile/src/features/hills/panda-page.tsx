import { useQuery } from "@tanstack/react-query";
import { type Href, router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { HILL_INK } from "@/design/hill-light";
import { HILL_TYPE } from "@/design/hill-type";
import { useNow } from "@/features/my-panda/store";
import { pandaIndexQueryOptions } from "@/features/pandas/pandas";

import { groundAt } from "@/design/ground";
import { CHENGDU } from "@/design/sun";
import { PressWords } from "./press";
import { sittersQueryOptions } from "./sitters";
import { StoryPage } from "./story-page";

const hillOf = (slug: string): Href => ({ pathname: "/", params: { panda: slug } });

/** A panda without a place on the hills: one that has died, or one with no picture yet. The others are shown there. */
export function PandaPage({ slug }: { slug: string }) {
  const insets = useSafeAreaInsets();
  const now = useNow();
  const { data: sitters, isError } = useQuery(sittersQueryOptions());
  const { data: pandas } = useQuery(pandaIndexQueryOptions());
  const sits = sitters?.some((sitter) => sitter.slug === slug) ?? false;
  useEffect(() => {
    if (sits) router.dismissTo(hillOf(slug));
  }, [sits, slug]);

  const ground = groundAt(now.getTime(), CHENGDU);
  const looking = sits || (!sitters && !isError);
  const panda = pandas?.find((item) => item.slug === slug);
  return (
    <View style={[styles.page, { backgroundColor: ground.tones[0] }]}>
      <StatusBar style={ground.ink === HILL_INK.light ? "light" : "dark"} />
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 14 }}>
        <View style={styles.back}>
          <PressWords label="回去" color={ground.ink} onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))} />
        </View>
        {panda && !looking ? (
          <Text accessibilityRole="header" style={[HILL_TYPE.title, styles.name, { color: ground.ink }]}>
            {panda.name}
          </Text>
        ) : null}
        {looking ? (
          <Text style={[HILL_TYPE.story, styles.name, { color: ground.ink }]}>正在找它</Text>
        ) : pandas && !panda ? (
          <View style={styles.back}>
            <Text style={[HILL_TYPE.story, styles.nobody, { color: ground.ink }]}>这里没有这只熊猫。</Text>
            <PressWords label="回到山坡上" color={ground.tones[0]} fill={ground.ink} onPress={() => router.replace("/")} />
          </View>
        ) : (
          <StoryPage slug={slug} ground={ground} now={now} onOpen={(next) => router.push({ pathname: "/pandas/[slug]", params: { slug: next } })} />
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, width: "100%", maxWidth: 480, alignSelf: "center" },
  back: { alignItems: "flex-start", paddingHorizontal: 22 },
  nobody: { paddingTop: 12, paddingBottom: 20 },
  name: { paddingHorizontal: 22, paddingTop: 12, paddingBottom: 20 },
});
