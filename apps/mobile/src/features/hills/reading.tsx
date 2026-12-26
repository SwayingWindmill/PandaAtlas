import { useRef } from "react";
import { type GestureResponderEvent, Platform, ScrollView, StyleSheet, View } from "react-native";

import { useNow } from "@/features/my-panda/store";

import { FRONT_HEIGHT } from "./front-hill";
import { groundAt } from "@/design/ground";
import { CHENGDU } from "@/design/sun";
import type { Sitter } from "./land";
import { Ridge } from "./ridge";
import type { HillScene } from "./scene";
import { type StoryLinks, StoryPage } from "./story-page";

/** Sideways this far, a finger on the panda turns its day instead of scrolling. */
const SIDEWAYS = 10;
/** The sky's words are gone once the story is this far up. */
export const FADED_AT = 160;

// The browser would otherwise keep a sideways drag for itself.
const LET_SCROLL = Platform.OS === "web" ? ({ touchAction: "pan-y" } as object) : null;

/** The story of the panda in front, waiting below the front hill. */
export function Reading({ scene, panda, height, bottom, more, onScrolled, onTap, onOpen }: {
  scene: HillScene;
  panda: Sitter;
  height: number;
  bottom: number;
  /** Where a fan goes from their own panda. */
  more: StoryLinks | null;
  onScrolled: (y: number) => void;
  /** The panda under the finger, or −1. */
  onTap: (index: number) => void;
  onOpen: (slug: string) => void;
}) {
  const now = useNow();
  const ground = groundAt(now.getTime(), panda.home ?? CHENGDU);
  const touch = useRef({ x: 0, y: 0, left: 0, top: 0, turning: false });

  function start({ nativeEvent: { pageX, pageY, locationX, locationY } }: GestureResponderEvent) {
    touch.current = { x: pageX, y: pageY, left: pageX - locationX, top: pageY - locationY, turning: false };
  }
  function move({ nativeEvent: { pageX, pageY } }: GestureResponderEvent) {
    const at = touch.current;
    const dx = pageX - at.x;
    if (!at.turning && Math.abs(dx) > SIDEWAYS && Math.abs(dx) > Math.abs(pageY - at.y)) at.turning = true;
    if (at.turning) scene.turnDay(dx / 390);
  }
  function end({ nativeEvent: { pageX, pageY } }: GestureResponderEvent) {
    const at = touch.current;
    if (at.turning) return scene.turnDay(null);
    if (Math.hypot(pageX - at.x, pageY - at.y) < SIDEWAYS) onTap(scene.pick(at.x - at.left, at.y - at.top));
  }

  return (
    <ScrollView
      style={StyleSheet.absoluteFill}
      showsVerticalScrollIndicator={false}
      scrollEventThrottle={16}
      onScroll={({ nativeEvent }) => {
        const y = Math.max(0, nativeEvent.contentOffset.y);
        scene.scrollTo(y);
        onScrolled(Math.min(FADED_AT, y));
      }}
    >
      <View
        style={[{ height: height - FRONT_HEIGHT - bottom }, LET_SCROLL]}
        onStartShouldSetResponder={() => true}
        onResponderGrant={start}
        onResponderMove={move}
        onResponderRelease={end}
        onResponderTerminationRequest={() => !touch.current.turning}
        onResponderTerminate={() => scene.turnDay(null)}
      />
      <View style={{ backgroundColor: ground.tones[0], paddingTop: 18, minHeight: height * 0.7 }}>
        <Ridge edge="front" color={ground.tones[0]} style={styles.edge} />
        <StoryPage slug={panda.slug} ground={ground} now={now} onOpen={onOpen} more={more} />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({ edge: { top: -39 } });
