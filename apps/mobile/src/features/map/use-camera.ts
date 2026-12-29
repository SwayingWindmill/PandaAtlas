import { useState } from "react";
import { type SharedValue, Easing, useDerivedValue, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";

import { type Camera, type Flight, type Stage, along, flight, stay, within } from "./camera";

const EASE = Easing.inOut(Easing.cubic);
const GLIDE = Easing.out(Easing.cubic);

export interface MapCamera {
  view: Readonly<SharedValue<Camera>>;
  /** Where it is, or where it is on its way to: the marks are laid out for that. */
  goal: Camera;
  /** How long the way there takes. */
  length: number;
  flyTo: (camera: Camera, ms?: number, glide?: boolean) => void;
  /** Follows a finger. */
  hold: (camera: Camera) => void;
}

export function useCamera(start: Camera, stage: Stage): MapCamera {
  const still = useReducedMotion();
  const [{ goal, length }, setAim] = useState({ goal: start, length: 0 });
  const leg = useSharedValue<Flight>(stay(start));
  const part = useSharedValue(1);
  const view = useDerivedValue(() => along(leg.get(), part.get()));
  return {
    view,
    goal,
    length,
    flyTo: (camera, ms = 700, glide = false) => {
      const to = within(camera, stage);
      const way = flight(view.get(), to, stage.width);
      const duration = still ? 0 : ms * way.length;
      setAim({ goal: to, length: duration });
      leg.set(way.flight);
      part.set(0);
      part.set(withTiming(1, { duration, easing: glide ? GLIDE : EASE }));
    },
    hold: (camera) => {
      leg.set(stay(within(camera, stage)));
      part.set(1);
    },
  };
}
