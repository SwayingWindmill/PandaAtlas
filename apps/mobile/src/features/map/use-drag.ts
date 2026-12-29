import { useRef } from "react";
import type { GestureResponderEvent, ViewProps } from "react-native";

import { type Camera, type Stage, middleOf, within } from "./camera";
import type { MapCamera } from "./use-camera";

/** A finger that moves less than this is a tap. */
const SLACK = 6;
/** How long the map glides on after the finger has left it. */
const GLIDE = 170;

interface Hold {
  camera: Camera;
  /** The middle of the fingers, and how far they are apart. */
  x: number;
  y: number;
  apart: number;
  fingers: number;
  speedX: number;
  speedY: number;
  at: number;
}

function fingersOf({ nativeEvent: { touches, pageX, pageY } }: GestureResponderEvent) {
  const [one, two] = touches;
  if (!one || !two) return { x: one?.pageX ?? pageX, y: one?.pageY ?? pageY, apart: 0, fingers: 1 };
  return { x: (one.pageX + two.pageX) / 2, y: (one.pageY + two.pageY) / 2, apart: Math.hypot(one.pageX - two.pageX, one.pageY - two.pageY), fingers: 2 };
}

/** One finger pulls the map, two change how near it is. */
export function useDrag({ view, hold, flyTo }: MapCamera, stage: Stage, onPull: () => void): ViewProps {
  const start = useRef({ x: 0, y: 0 });
  const held = useRef<Hold | null>(null);
  const grab = (event: GestureResponderEvent) => {
    const camera = view.get();
    held.current = { camera, ...fingersOf(event), speedX: 0, speedY: 0, at: event.nativeEvent.timestamp };
    hold(camera);
  };
  const letGo = () => {
    const last = held.current;
    held.current = null;
    if (last) flyTo({ ...last.camera, x: last.camera.x - (last.speedX * GLIDE) / last.camera.k, y: last.camera.y - (last.speedY * GLIDE) / last.camera.k }, 420, true);
  };
  return {
    onStartShouldSetResponderCapture: (event) => {
      start.current = fingersOf(event);
      return event.nativeEvent.touches.length > 1;
    },
    onStartShouldSetResponder: () => true,
    onMoveShouldSetResponder: (event) => {
      const { x, y, fingers } = fingersOf(event);
      return fingers > 1 || Math.hypot(x - start.current.x, y - start.current.y) > SLACK;
    },
    onResponderTerminationRequest: () => false,
    onResponderGrant: grab,
    onResponderMove: (event) => {
      const before = held.current;
      if (!before) return grab(event);
      const now = fingersOf(event);
      if (now.fingers > 1 || Math.hypot(now.x - start.current.x, now.y - start.current.y) > SLACK) onPull();
      // Another finger moves the middle: start again from there.
      if (now.fingers !== before.fingers) return void (held.current = { ...before, ...now, speedX: 0, speedY: 0 });
      const { k } = within({ ...before.camera, k: now.apart && before.apart ? (before.camera.k * now.apart) / before.apart : before.camera.k }, stage);
      const [awayX, awayY] = [now.x - stage.width / 2, now.y - middleOf(stage)];
      // The spot under the fingers stays under them.
      const camera = within({
        k,
        x: before.camera.x + (before.x - stage.width / 2) / before.camera.k - awayX / k,
        y: before.camera.y + (before.y - middleOf(stage)) / before.camera.k - awayY / k,
      }, stage);
      const time = Math.max(1, event.nativeEvent.timestamp - before.at);
      const mix = (speed: number, moved: number) => 0.6 * (moved / time) + 0.4 * speed;
      held.current = { camera, ...now, speedX: now.fingers > 1 ? 0 : mix(before.speedX, now.x - before.x), speedY: now.fingers > 1 ? 0 : mix(before.speedY, now.y - before.y), at: event.nativeEvent.timestamp };
      hold(camera);
    },
    onResponderRelease: letGo,
    onResponderTerminate: letGo,
  };
}
