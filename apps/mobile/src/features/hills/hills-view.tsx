import { type ExpoWebGLRenderingContext, GLView } from "expo-gl";
import { useIsFocused } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { AppState, type GestureResponderEvent, Platform, StyleSheet, View } from "react-native";

import { reportError } from "@/lib/error-reporting";

import { createAlbum } from "./album";
import type { Sitter } from "./land";
import { createPainter } from "./paint";
import type { HillScene } from "./scene";

/** A finger that moves less than this is a tap. */
const SLIP = 8;

export function useFrames(scene: HillScene, running: boolean) {
  useEffect(() => {
    if (!running) return;
    let next = 0;
    let quiet = false;
    let skipped = false;
    const draw = (now: number) => {
      next = requestAnimationFrame(draw);
      // Only their breath moves: every other frame will do, and the phone stays cool.
      if (quiet && !skipped) {
        skipped = true;
        return;
      }
      skipped = false;
      quiet = !scene.frame(now);
    };
    next = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(next);
  }, [scene, running]);
}

function useInFront(): boolean {
  const focused = useIsFocused();
  const [open, setOpen] = useState(AppState.currentState !== "background");
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => setOpen(state !== "background"));
    return () => subscription.remove();
  }, []);
  return focused && open;
}

/** The hills, and the finger that walks over them. */
export function HillsView({ scene, sitters, bottomInset, onReady, onBroken, onTap }: {
  scene: HillScene;
  sitters: readonly Sitter[];
  bottomInset: number;
  /** Once, when the pictures are in and the first frame can be drawn. */
  onReady: () => void;
  /** This phone cannot draw them, or their pictures did not come. */
  onBroken: () => void;
  onTap: (index: number) => void;
}) {
  const [ready, setReady] = useState(false);
  useFrames(scene, useInFront() && ready);
  const touch = useRef({ x: 0, y: 0, lastX: 0, lastY: 0, time: 0, speed: 0, moved: false, left: 0, top: 0 });

  function fail(error: unknown) {
    reportError(error, "hills");
    onBroken();
  }

  function create(gl: ExpoWebGLRenderingContext | WebGLRenderingContext) {
    try {
      const painter = createPainter(gl as WebGL2RenderingContext);
      const album = createAlbum(painter, sitters, (error) => reportError(error, "hills"));
      scene.paintWith(painter, album);
      album.ready.then(
        () => {
          setReady(true);
          onReady();
        },
        fail,
      );
    } catch (error) {
      fail(error);
    }
  }

  function start({ nativeEvent: { pageX, pageY, locationX, locationY, timestamp } }: GestureResponderEvent) {
    touch.current = { x: pageX, y: pageY, lastX: pageX, lastY: pageY, time: timestamp, speed: 0, moved: false, left: pageX - locationX, top: pageY - locationY };
    scene.hold();
  }
  function move({ nativeEvent: { pageX, pageY, timestamp } }: GestureResponderEvent) {
    const at = touch.current;
    if (!at.moved && Math.hypot(pageX - at.x, pageY - at.y) < SLIP) return;
    at.moved = true;
    const dy = pageY - at.lastY;
    scene.walk(pageX - at.lastX, dy);
    at.speed += ((dy * 1000) / Math.max(4, timestamp - at.time) - at.speed) * 0.35;
    Object.assign(at, { lastX: pageX, lastY: pageY, time: timestamp });
  }
  function end({ nativeEvent: { timestamp } }: GestureResponderEvent) {
    const at = touch.current;
    scene.letGo(at.moved && timestamp - at.time < 60 ? at.speed : 0);
    if (!at.moved) onTap(scene.pick(at.x - at.left, at.y - at.top));
  }

  const wheel = Platform.OS === "web" ? { onWheel: (event: { deltaY: number }) => scene.roll(-event.deltaY) } : null;
  return (
    <View
      style={StyleSheet.absoluteFill}
      onLayout={({ nativeEvent: { layout } }) => scene.size(layout.width, layout.height, bottomInset)}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderTerminationRequest={() => false}
      onResponderGrant={start}
      onResponderMove={move}
      onResponderRelease={end}
      onResponderTerminate={() => scene.letGo(0)}
      {...wheel}
    >
      <GLView style={[StyleSheet.absoluteFill, { pointerEvents: "none" }]} onContextCreate={create} msaaSamples={0} />
    </View>
  );
}
